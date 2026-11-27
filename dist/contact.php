<?php
/**
 * Contact handler — youssefelouardi.com
 * No database: secure email notification + minimal log without personal data.
 * Works on standard Hostinger PHP hosting (mail()). For better deliverability,
 * create the mailbox no-reply@youssefelouardi.com (or set FROM to an existing one).
 */
declare(strict_types=1);

const TO_EMAIL   = 'contact@youssefelouardi.com';
const FROM_EMAIL = 'no-reply@youssefelouardi.com';
const SITE_NAME  = 'youssefelouardi.com';
const RATE_MAX   = 5;      // submissions
const RATE_WIN   = 3600;   // per hour, per IP
const MIN_FILL_MS = 3000;  // humans need more than 3s to fill the form

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;
$lang = in_array($_POST['lang'] ?? '', ['fr', 'en', 'ar'], true) ? $_POST['lang'] : 'fr';

function respond(bool $ok, int $status = 200, array $extra = []): void {
    global $wantsJson, $lang;
    http_response_code($status);
    if ($wantsJson) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => $ok] + $extra);
    } else {
        // No personal data in the URL — only a status flag.
        header('Location: /' . $lang . '/contact/' . ($ok ? '?sent=1' : '?error=1'), true, 303);
    }
    exit;
}

function storage_dir(): string {
    $dir = dirname(__DIR__) . '/contact-data';           // outside public_html when possible
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) $dir = sys_get_temp_dir() . '/yeo-contact';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    return $dir;
}

function log_event(string $type, string $result): void {
    // Minimal journal: timestamp, request type, language, result. No name, email or message.
    global $lang;
    @file_put_contents(storage_dir() . '/journal.log', sprintf("%s\t%s\t%s\t%s\n", gmdate('c'), $type, $lang, $result), FILE_APPEND | LOCK_EX);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') respond(false, 405);

// Same-origin check
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== ($_SERVER['HTTP_HOST'] ?? '')) respond(false, 403);

// Honeypot + timing: silently accept bots so they don't retry.
$ts = (int)($_POST['ts'] ?? 0);
if (!empty($_POST['website']) || ($ts > 0 && (microtime(true) * 1000 - $ts) < MIN_FILL_MS)) {
    log_event('spam', 'dropped');
    respond(true);
}

// Rate limiting per hashed IP
$ipHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . __FILE__);
$rateFile = storage_dir() . '/rate.json';
$fh = @fopen($rateFile, 'c+');
if ($fh) {
    flock($fh, LOCK_EX);
    $data = json_decode(stream_get_contents($fh) ?: '{}', true) ?: [];
    $now = time();
    foreach ($data as $k => $hits) {
        $data[$k] = array_values(array_filter($hits, fn($t) => $t > $now - RATE_WIN));
        if (!$data[$k]) unset($data[$k]);
    }
    if (count($data[$ipHash] ?? []) >= RATE_MAX) {
        flock($fh, LOCK_UN); fclose($fh);
        log_event('rate', 'blocked');
        respond(false, 429);
    }
    $data[$ipHash][] = $now;
    ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($data));
    flock($fh, LOCK_UN); fclose($fh);
}

// Validation
$line = fn(string $k, int $max) => mb_substr(trim(preg_replace('/[\r\n\t]+/', ' ', (string)($_POST[$k] ?? ''))), 0, $max);
$type     = ($_POST['type'] ?? '') === 'partnership' ? 'partnership' : 'business';
$name     = $line('name', 120);
$email    = $line('email', 190);
$company  = $line('company', 160);
$role     = $line('role', 120);
$phone    = $line('phone', 40);
$sector   = $line('sector', 120);
$sectorO  = $line('sector_other', 120);
$need     = $line('need', 120);
$needO    = $line('need_other', 120);
$budget   = $line('budget', 80);
$deadline = $line('deadline', 80);
$source   = $line('source', 200);
$message  = mb_substr(trim((string)($_POST['message'] ?? '')), 0, 5000);
$marketing = ($_POST['marketing'] ?? '') === 'yes';

$errors = [];
if ($name === '') $errors['name'] = 'required';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $errors['email'] = 'email';
if ($company === '') $errors['company'] = 'required';
if (mb_strlen($message) < 10) $errors['message'] = 'required';
if ($errors) { log_event($type, 'invalid'); respond(false, 422, ['errors' => $errors]); }

// Notification to the owner
$typeLabel = $type === 'partnership' ? 'Partnership / Ventures' : 'Business / ABEXEN';
$rows = [
    'Type'            => $typeLabel,
    'Langue'          => strtoupper($lang),
    'Nom'             => $name,
    'Email'           => $email,
    'Entreprise/projet' => $company,
    'Fonction'        => $role,
    'Téléphone'       => $phone,
    'Secteur'         => trim($sector . ($sectorO ? ' — ' . $sectorO : '')),
    'Besoin'          => trim($need . ($needO ? ' — ' . $needO : '')),
    'Budget'          => $budget,
    'Échéance'        => $deadline,
    'Consentement prospection' => $marketing ? 'OUI (case cochée)' : 'non',
    'Source'          => $source !== '' ? $source : 'direct',
    'Date (UTC)'      => gmdate('Y-m-d H:i:s'),
];
$body = "Nouvelle demande reçue via " . SITE_NAME . "\n\n";
foreach ($rows as $k => $v) if ($v !== '') $body .= str_pad($k . ' :', 28) . $v . "\n";
$body .= "\nMessage :\n" . str_repeat('-', 40) . "\n" . $message . "\n" . str_repeat('-', 40) . "\n";
$body .= "\nRappel : ne pas transférer cette demande à un tiers (y compris ABEXEN) sans en informer la personne.\n";

$enc = fn(string $s) => '=?UTF-8?B?' . base64_encode($s) . '?=';
$subject = $enc(sprintf('[%s] %s — %s', SITE_NAME, $typeLabel, $company));
$headers = implode("\r\n", [
    'From: ' . $enc('Site Youssef El Ouardi') . ' <' . FROM_EMAIL . '>',
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'X-Mailer: YEO-Contact',
]);
$sent = @mail(TO_EMAIL, $subject, $body, $headers, '-f' . FROM_EMAIL);
if (!$sent) { log_event($type, 'mail_failed'); respond(false, 502); }

// Acknowledgement (fixed text, does not echo the visitor's message)
$ack = [
    'fr' => ['Votre demande a bien été reçue', "Bonjour,\n\nMerci pour votre message. Votre demande a bien été reçue et une réponse vous sera apportée dans les meilleurs délais.\n\nYoussef El Ouardi\nhttps://youssefelouardi.com\n\nVous recevez cet email car ce formulaire a été rempli avec votre adresse. Si ce n’est pas le cas, ignorez-le."],
    'en' => ['Your request has been received', "Hello,\n\nThank you for your message. Your request has been received and you will get a reply as soon as possible.\n\nYoussef El Ouardi\nhttps://youssefelouardi.com\n\nYou are receiving this email because the contact form was submitted with your address. If that was not you, please ignore it."],
    'ar' => ['تم استلام طلبك', "مرحبًا،\n\nشكرًا على رسالتك. تم استلام طلبك وسيتم الرد عليك في أقرب الآجال.\n\nيوسف الوردي\nhttps://youssefelouardi.com\n\nتصلك هذه الرسالة لأن استمارة التواصل أُرسلت بعنوانك. إذا لم تكن أنت، يرجى تجاهلها."],
][$lang];
@mail($email, $enc($ack[0]), $ack[1], implode("\r\n", [
    'From: ' . $enc('Youssef El Ouardi') . ' <' . FROM_EMAIL . '>',
    'Reply-To: ' . TO_EMAIL,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'Auto-Submitted: auto-replied',
]), '-f' . FROM_EMAIL);

log_event($type, 'sent');
respond(true);
