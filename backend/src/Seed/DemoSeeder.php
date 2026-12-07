<?php

declare(strict_types=1);

namespace App\Seed;

use App\Media\Storage;
use PDO;
use RuntimeException;
use Throwable;

final class DemoSeeder
{
    use \App\Seed\DemoSeederOrchestration,
        \App\Seed\DemoSeederMediaImport,
        \App\Seed\DemoSeederCollectionSetup,
        \App\Seed\DemoSeederPostSeeds,
        \App\Seed\DemoSeederCommunitySeeds,
        \App\Seed\DemoSeederGallerySeeds,
        \App\Seed\DemoSeederCommerceSeeds,
        \App\Seed\DemoSeederNotificationSeeds,
        \App\Seed\DemoSeederSeedValues;

    private const IMAGE_FILES = [
        'temple-hero.jpg',
        'ellene-stage.jpg',
        'sanctuary.jpg',
        'art-anubis.jpg',
        'art-queen.jpg',
        'art-pyramid-city.jpg',
        'art-scarab.jpg',
        'event-live.jpg',
        'shop-merch.jpg',
    ];

    /** @var array<string, int> */
    private array $memberIds = [];

    /** @var array<string, int> */
    private array $mediaIds = [];

    /** @var array<string, int> */
    private array $collectionIds = [];


























    }
