<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Auth\Csrf;
use App\Domain\Gallery;
use App\Domain\Newsletters;
use App\Domain\Premium;
use App\Http\Guard;
use App\Http\Request;
use App\Http\Response;
use InvalidArgumentException;
use PDOException;

final class ContentController
{
    use \App\Http\Controllers\ContentControllerNewsletters,
        \App\Http\Controllers\ContentControllerGalleryTaxonomy,
        \App\Http\Controllers\ContentControllerGalleryItems,
        \App\Http\Controllers\ContentControllerPremiumContent,
        \App\Http\Controllers\ContentControllerTextValidation,
        \App\Http\Controllers\ContentControllerRequestData,
        \App\Http\Controllers\ContentControllerIdentifiers;

    private const LINK_PATHS = [
        '/wall', '/members', '/events', '/ellene', '/sanctuary',
        '/gallery', '/oracle', '/shop', '/membership',
    ];

}
