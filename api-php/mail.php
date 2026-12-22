<?php
declare(strict_types=1);

/**
 * Simple SMTP client (supports SSL port 465, STARTTLS port 587, plain SMTP)
 * with zero external Composer dependencies.
 */
function smtp_read($socket): string
{
    $data = '';
    while ($line = fgets($socket, 515)) {
        $data .= $line;
        if (isset($line[3]) && $line[3] === ' ') {
            break;
        }
    }
    return $data;
}

function smtp_cmd($socket, string $cmd, array $expectedCodes): void
{
    fwrite($socket, $cmd . "\r\n");
    $resp = smtp_read($socket);
    $code = (int) substr($resp, 0, 3);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException('SMTP error on command [' . strtok($cmd, ' ') . ']: ' . trim($resp));
    }
}

function send_smtp_mail(array $smtp, string $fromEmail, string $fromName, string $toEmail, string $subject, string $htmlBody): void
{
    $host = trim((string) ($smtp['host'] ?? ''));
    $port = (int) ($smtp['port'] ?? 587);
    $secure = !empty($smtp['secure']);
    $user = trim((string) ($smtp['auth']['user'] ?? ''));
    $pass = (string) ($smtp['auth']['pass'] ?? '');

    if ($host === '' || $port <= 0) {
        throw new RuntimeException('SMTP host or port missing.');
    }

    $remote = ($secure || $port === 465) ? ('ssl://' . $host . ':' . $port) : ('tcp://' . $host . ':' . $port);
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
        ],
    ]);

    $socket = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
    if (!$socket) {
        throw new RuntimeException("SMTP connect failed: {$errstr} ({$errno})");
    }
    stream_set_timeout($socket, 15);

    try {
        $greeting = smtp_read($socket);
        if ((int) substr($greeting, 0, 3) !== 220) {
            throw new RuntimeException('SMTP invalid greeting: ' . trim($greeting));
        }

        $ehloHost = preg_replace('/[^a-zA-Z0-9.\-]/', '', $_SERVER['HTTP_HOST'] ?? 'localhost') ?: 'localhost';
        smtp_cmd($socket, 'EHLO ' . $ehloHost, [250]);

        if (!$secure && $port !== 465) {
            fwrite($socket, "STARTTLS\r\n");
            $tlsResp = smtp_read($socket);
            if ((int) substr($tlsResp, 0, 3) === 220) {
                $crypto = @stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
                if (!$crypto) {
                    throw new RuntimeException('SMTP STARTTLS handshake failed.');
                }
                smtp_cmd($socket, 'EHLO ' . $ehloHost, [250]);
            }
        }

        if ($user !== '' && $pass !== '') {
            smtp_cmd($socket, 'AUTH LOGIN', [334]);
            smtp_cmd($socket, base64_encode($user), [334]);
            smtp_cmd($socket, base64_encode($pass), [235]);
        }

        smtp_cmd($socket, 'MAIL FROM:<' . $fromEmail . '>', [250]);
        smtp_cmd($socket, 'RCPT TO:<' . $toEmail . '>', [250, 251]);
        smtp_cmd($socket, 'DATA', [354]);

        $safeFromName = str_replace(["\r", "\n", '"'], '', $fromName);
        $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $headers = [
            'Date: ' . gmdate('r'),
            'From: "' . $safeFromName . '" <' . $fromEmail . '>',
            'To: <' . $toEmail . '>',
            'Subject: ' . $encodedSubject,
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ];

        $body = chunk_split(base64_encode($htmlBody));
        $payload = implode("\r\n", $headers) . "\r\n\r\n" . $body . "\r\n.";
        smtp_cmd($socket, $payload, [250]);
        @fwrite($socket, "QUIT\r\n");
    } finally {
        fclose($socket);
    }
}

/**
 * Sends customer + admin order confirmation emails using DB settings (same keys as api/server.js).
 */
function send_order_emails(array $order): void
{
    try {
        $stmt = get_db()->prepare('SELECT `settingKey`, `value` FROM `settings` WHERE `settingKey` IN (?, ?)');
        $stmt->execute(['smtp_config', 'admin_notify_email']);
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[$r['settingKey']] = decode_json_col($r['value'], null);
        }

        $smtp = $rows['smtp_config'] ?? null;
        $adminEmail = trim((string) ($rows['admin_notify_email'] ?? ''));
        if (!is_array($smtp) || $adminEmail === '') {
            return;
        }

        $fromEmail = trim((string) ($smtp['senderEmail'] ?? $smtp['auth']['user'] ?? ''));
        $fromName = (string) ($smtp['senderName'] ?? 'Pharmacy Universal');
        if ($fromEmail === '') {
            return;
        }

        $orderRef = esc_html(strtoupper(substr((string) ($order['_id'] ?? ''), -6)));
        $billing = $order['billingDetails'] ?? [];
        $firstName = esc_html($billing['firstName'] ?? '');
        $lastName = esc_html($billing['lastName'] ?? '');
        $customerEmailRaw = trim((string) ($billing['email'] ?? ''));
        $customerEmail = esc_html($customerEmailRaw);
        $phone = esc_html($billing['phone'] ?? '');
        $addressLine = esc_html(
            trim(($billing['address'] ?? '') . ', ' . ($billing['city'] ?? '') . ', ' . ($billing['state'] ?? '') . ' ' . ($billing['zip'] ?? ''))
        );
        $paymentMethod = esc_html($order['paymentMethod'] ?? 'Direct Bank Transfer');
        $totalAmount = number_format((float) ($order['totalAmount'] ?? 0), 2, '.', '');

        $rowsHtml = '';
        foreach (($order['items'] ?? []) as $item) {
            $name = esc_html($item['name'] ?? '');
            $pkg = esc_html($item['selectedPackage']['name'] ?? '');
            $qty = (int) ($item['quantity'] ?? 1);
            $price = (float) ($item['selectedPackage']['price'] ?? 0);
            $lineTotal = number_format($price * $qty, 2, '.', '');
            $rowsHtml .= "
              <tr>
                <td style=\"padding: 10px; border-bottom: 1px solid #eee;\">{$name} ({$pkg})</td>
                <td style=\"padding: 10px; text-align: center; border-bottom: 1px solid #eee;\">{$qty}</td>
                <td style=\"padding: 10px; text-align: right; border-bottom: 1px solid #eee;\">\${$lineTotal}</td>
              </tr>";
        }

        $userHtml = "
          <div style=\"font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee;\">
            <h2 style=\"color: #4CAF50;\">Thank you for your order!</h2>
            <p>Hi {$firstName},</p>
            <p>We've received your order and it's being processed. Your order ID is <strong>#{$orderRef}</strong>.</p>
            <table style=\"width: 100%; border-collapse: collapse; margin: 20px 0;\">
              <thead>
                <tr style=\"background: #f8f8f8;\">
                  <th style=\"padding: 10px; text-align: left; border-bottom: 2px solid #eee;\">Product</th>
                  <th style=\"padding: 10px; text-align: center; border-bottom: 2px solid #eee;\">Qty</th>
                  <th style=\"padding: 10px; text-align: right; border-bottom: 2px solid #eee;\">Price</th>
                </tr>
              </thead>
              <tbody>{$rowsHtml}</tbody>
              <tfoot>
                <tr>
                  <td colspan=\"2\" style=\"padding: 10px; text-align: right; font-weight: bold;\">Total:</td>
                  <td style=\"padding: 10px; text-align: right; font-weight: bold; color: #4CAF50;\">\${$totalAmount}</td>
                </tr>
              </tfoot>
            </table>
            <p><strong>Payment Method:</strong> {$paymentMethod}</p>
            <p>If you have any questions, feel free to contact us.</p>
            <p>Best regards,<br/>Pharma Universal Team</p>
          </div>";

        $adminHtml = "
          <div style=\"font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee;\">
            <h2 style=\"color: #2196F3;\">New Order Notification</h2>
            <p>A new order has been placed on the website.</p>
            <p><strong>Order ID:</strong> #{$orderRef}</p>
            <p><strong>Customer:</strong> {$firstName} {$lastName} ({$customerEmail})</p>
            <p><strong>Phone:</strong> {$phone}</p>
            <p><strong>Address:</strong> {$addressLine}</p>
            <table style=\"width: 100%; border-collapse: collapse; margin: 20px 0;\">
              <thead>
                <tr style=\"background: #f8f8f8;\">
                  <th style=\"padding: 10px; text-align: left; border-bottom: 2px solid #eee;\">Product</th>
                  <th style=\"padding: 10px; text-align: center; border-bottom: 2px solid #eee;\">Qty</th>
                  <th style=\"padding: 10px; text-align: right; border-bottom: 2px solid #eee;\">Price</th>
                </tr>
              </thead>
              <tbody>{$rowsHtml}</tbody>
              <tfoot>
                <tr>
                  <td colspan=\"2\" style=\"padding: 10px; text-align: right; font-weight: bold;\">Total:</td>
                  <td style=\"padding: 10px; text-align: right; font-weight: bold; color: #2196F3;\">\${$totalAmount}</td>
                </tr>
              </tfoot>
            </table>
            <p><strong>Payment Method:</strong> {$paymentMethod}</p>
          </div>";

        if ($customerEmailRaw !== '' && preg_match(EMAIL_REGEX, $customerEmailRaw)) {
            send_smtp_mail($smtp, $fromEmail, $fromName, $customerEmailRaw, "Order Received #{$orderRef}", $userHtml);
        }
        send_smtp_mail($smtp, $fromEmail, $fromName, $adminEmail, "New Order Placed #{$orderRef}", $adminHtml);
    } catch (Throwable $e) {
        error_log('Order email failed: ' . $e->getMessage());
    }
}
