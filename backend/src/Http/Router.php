<?php

declare(strict_types=1);

namespace App\Http;

use InvalidArgumentException;

final class Router
{
    /**
     * @var list<array{
     *     method: string,
     *     pattern: string,
     *     regex: string,
     *     parameters: list<string>,
     *     handler: callable,
     *     guard: ?callable
     * }>
     */
    private array $routes = [];

    /**
     * @param list<array{0: string, 1: string, 2: callable, 3?: ?callable}> $routes
     */
    public function __construct(array $routes = [])
    {
        foreach ($routes as $route) {
            if (!isset($route[0], $route[1], $route[2])) {
                throw new InvalidArgumentException('A route requires a method, a pattern and a handler.');
            }

            $this->add(
                $route[0],
                $route[1],
                $route[2],
                $route[3] ?? null,
            );
        }
    }

    public function add(string $method, string $pattern, callable $handler, ?callable $guard = null): void
    {
        $method = strtoupper(trim($method));

        if ($method === '' || preg_match('/\A[A-Z]+\z/D', $method) !== 1) {
            throw new InvalidArgumentException('A route requires a valid HTTP method.');
        }

        if ($pattern === '' || $pattern[0] !== '/') {
            throw new InvalidArgumentException('A route pattern must start with /.');
        }

        $parameters = [];
        $regex = '';
        $offset = 0;
        preg_match_all('/\{([A-Za-z_][A-Za-z0-9_]*)\}/', $pattern, $matches, PREG_OFFSET_CAPTURE);

        foreach ($matches[0] as $index => [$placeholder, $placeholderOffset]) {
            $name = $matches[1][$index][0];
            if (in_array($name, $parameters, true)) {
                throw new InvalidArgumentException('A route parameter name must be unique.');
            }

            $regex .= preg_quote(substr($pattern, $offset, $placeholderOffset - $offset), '~');
            $regex .= '(?P<' . $name . '>[^/]+)';
            $parameters[] = $name;
            $offset = $placeholderOffset + strlen($placeholder);
        }

        $regex .= preg_quote(substr($pattern, $offset), '~');

        $this->routes[] = [
            'method' => $method,
            'pattern' => $pattern,
            'regex' => '~\A' . $regex . '\z~D',
            'parameters' => $parameters,
            'handler' => $handler,
            'guard' => $guard,
        ];
    }

    public function dispatch(Request $request): never
    {
        $pathMatched = false;

        foreach ($this->routes as $route) {
            if (preg_match($route['regex'], $request->path, $matches) !== 1) {
                continue;
            }

            $pathMatched = true;
            if ($route['method'] !== $request->method) {
                continue;
            }

            $parameters = [];
            foreach ($route['parameters'] as $name) {
                $parameters[$name] = rawurldecode($matches[$name]);
            }

            if ($route['guard'] !== null) {
                ($route['guard'])($request, $parameters);
            }

            ($route['handler'])($request, $parameters);
            Response::error('server_error', 'The route handler did not return a response.', 500, [], $request->requestId);
        }

        if ($pathMatched) {
            Response::error('method_not_allowed', 'The HTTP method is not allowed for this route.', 405, [], $request->requestId);
        }

        Response::error('not_found', 'The requested route was not found.', 404, [], $request->requestId);
    }
}
