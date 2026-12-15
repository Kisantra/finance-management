<?php

namespace App\Services;

use App\Http\Middleware\RedirectToFirstRunSetup;
use Illuminate\Support\Facades\File;
use SensitiveParameter;

class SetupToken
{
    public function issue(): string
    {
        $token = bin2hex(random_bytes(32));
        $expires = now()->addHours(24)->timestamp;
        File::replace(RedirectToFirstRunSetup::tokenPath(), 'sha256:'.hash('sha256', $token).':'.$expires, 0600);

        return $token;
    }

    public function digest(): ?string
    {
        $stored = trim((string) @file_get_contents(RedirectToFirstRunSetup::tokenPath()));
        if (preg_match('/\Asha256:([a-f0-9]{64}):(\d+)\z/', $stored, $matches)) {
            return (int) $matches[2] > now()->timestamp ? $matches[1] : null;
        }

        // Installations paused on older versions can still complete their original setup.
        return preg_match('/\A[a-f0-9]{32}\z/', $stored) ? hash('sha256', $stored) : null;
    }

    public function matches(#[SensitiveParameter] mixed $digest): bool
    {
        $current = $this->digest();

        return is_string($digest) && $current !== null && hash_equals($current, $digest);
    }
}
