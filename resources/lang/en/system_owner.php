<?php

return [
    'invalid_claim' => 'This claim link is invalid. Ask the server operator for a new link.',
    'owner_required' => 'Only the active System Owner can transfer ownership.',
    'different_account' => 'Choose a different account to receive ownership.',
    'active_account_required' => 'Choose an active account.',
    'already_initialized' => 'This installation already has an account or has previously had a System Owner.',
    'unavailable_owner_required' => 'An active System Owner account requires emergency recovery from a private terminal.',
    'recovery_owner_mismatch' => 'The supplied email differs from the current System Owner email.',
    'private_recovery_required' => 'Run emergency recovery from a private terminal and confirm it interactively.',
    'emergency_recovery_summary' => 'Emergency recovery at :site from :from to :to',
    'private_terminal_required' => 'Open a private terminal on the server to issue this link.',
    'valid_app_url_required' => 'Set APP_URL to a valid application address before issuing a link.',
    'existing_account_required' => 'The claim link is available once the installation has an account.',
    'no_new_claim' => 'An existing link is still valid or the installation already has a System Owner.',
    'setup_unavailable' => 'The setup link is available while a fresh installation is waiting for its first account.',
    'setup_ready' => 'The setup link has already been issued. Use --rotate to replace it.',
    'unknown_action' => 'Use the issue-claim, setup-link, or recover action.',
    'unknown_account' => 'Enter the exact ID or email of a central account.',
    'confirm_recovery' => 'Recover system ownership for this account?',
    'recovery_done' => 'System ownership was recovered and recorded in the history.',
];
