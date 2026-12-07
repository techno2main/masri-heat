<?php

declare(strict_types=1);

namespace App\Domain;

use App\Db\Connection;
use App\Support\Ulid;
use PDO;
use RuntimeException;
use Throwable;

final class Shop
{
    use \App\Domain\ShopProductCatalog,
        \App\Domain\ShopCartOperations,
        \App\Domain\ShopCheckout,
        \App\Domain\ShopOrderHistory,
        \App\Domain\ShopMoneyValues;

















        }
