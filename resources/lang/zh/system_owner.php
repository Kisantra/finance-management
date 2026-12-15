<?php

return [
    'invalid_claim' => '此认领链接已失效。请向服务器运维人员索取新链接。',
    'owner_required' => '只有处于启用状态的系统所有者才能转让所有权。',
    'different_account' => '请选择另一个账号接收所有权。',
    'active_account_required' => '请选择处于启用状态的账号。',
    'already_initialized' => '此安装已有账号，或此前已设立系统所有者。',
    'unavailable_owner_required' => '系统所有者账号仍处于启用状态时，需在私有终端执行紧急恢复。',
    'recovery_owner_mismatch' => '提供的电子邮箱与当前系统所有者的电子邮箱不同。',
    'private_recovery_required' => '请在私有终端执行紧急恢复，并手动确认。',
    'emergency_recovery_summary' => '在 :site 执行紧急恢复，从 :from 转交给 :to',
    'private_terminal_required' => '请在服务器上打开私有终端以签发链接。',
    'valid_app_url_required' => '签发链接前，请将 APP_URL 设为有效的应用地址。',
    'existing_account_required' => '安装已有账号后，才可签发认领链接。',
    'no_new_claim' => '原链接仍有效，或此安装已有系统所有者。',
    'setup_unavailable' => '仅当全新安装正等待创建首个账号时，才可签发安装链接。',
    'setup_ready' => '安装链接已签发。请使用 --rotate 替换链接。',
    'unknown_action' => '请使用 issue-claim、setup-link 或 recover 操作。',
    'unknown_account' => '请输入中央账号的确切 ID 或邮箱地址。',
    'confirm_recovery' => '确定为此账号恢复系统所有权吗？',
    'recovery_done' => '系统所有权已恢复并记入历史记录。',
];
