<?php

declare(strict_types=1);

namespace App\Db;

use App\Support\Env;
use InvalidArgumentException;
use PDO;
use RuntimeException;

final class Connection
{
    private static ?PDO $connection = null;

    public static function pdo(): PDO
    {
        if (self::$connection instanceof PDO) {
            return self::$connection;
        }

        $host = Env::get('DB_HOST', '127.0.0.1');
        $portValue = Env::get('DB_PORT', '3306');
        $database = Env::get('DB_NAME', 'ellene_masri_heat');
        $username = Env::get('DB_USER', 'root');
        $password = Env::get('DB_PASS', '');

        if ($host === null || !preg_match('/\A[A-Za-z0-9._:-]+\z/D', $host)) {
            throw new InvalidArgumentException('DB_HOST contains invalid characters.');
        }

        if ($database === null || !preg_match('/\A[A-Za-z0-9_]+\z/D', $database)) {
            throw new InvalidArgumentException('DB_NAME contains invalid characters.');
        }

        $port = filter_var(
            $portValue,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1, 'max_range' => 65535]],
        );
        if ($port === false) {
            throw new InvalidArgumentException('DB_PORT must be an integer between 1 and 65535.');
        }

        if ($username === null || $password === null) {
            throw new RuntimeException('Database credentials could not be loaded.');
        }

        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $host,
            $port,
            $database,
        );

        $pdo = new PDO($dsn, $username, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+00:00'");

        self::$connection = $pdo;
        return self::$connection;
    }
}
