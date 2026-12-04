<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * Kegagalan yang disengaja saat menonaktifkan, mengaktifkan kembali, atau
 * menghapus perusahaan. Pesannya sudah lewat `__()` dan aman ditampilkan.
 */
class CompanyLifecycleException extends RuntimeException {}
