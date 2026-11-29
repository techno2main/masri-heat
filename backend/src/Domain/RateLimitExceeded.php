<?php

declare(strict_types=1);

namespace App\Domain;

use RuntimeException;

final class RateLimitExceeded extends RuntimeException
{
    public function __construct(public readonly int $retryAfter)
    {
        parent::__construct('The request rate limit was exceeded.');
    }
}
