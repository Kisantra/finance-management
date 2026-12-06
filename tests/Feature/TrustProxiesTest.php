<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * Proksi di mesin yang sama (Tailscale Serve saat pengembangan jarak jauh) meneruskan
 * https + nama host lewat X-Forwarded-*; pengalihan harus ikut, bukan jatuh ke http://.
 */
class TrustProxiesTest extends TestCase
{
    public function test_redirect_follows_forwarded_https_host_from_local_proxy(): void
    {
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->withHeaders(['X-Forwarded-Proto' => 'https', 'X-Forwarded-Host' => 'pc.contoh.ts.net'])
            ->get('/choose-company')
            ->assertRedirect('https://pc.contoh.ts.net/login');
    }

    public function test_forwarded_headers_from_other_addresses_are_ignored(): void
    {
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])
            ->withHeaders(['X-Forwarded-Proto' => 'https', 'X-Forwarded-Host' => 'palsu.contoh'])
            ->get('/choose-company')
            ->assertRedirect('http://localhost/login');
    }
}
