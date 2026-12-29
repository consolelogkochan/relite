<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        {{-- 表示（明るい・暗い）を、描き始める前に決めて印を付ける（3-5c）。CSS と画面のコードより前に、その場に書く。
             決め方と鍵は resources/js/lib/theme.ts と同じ（tests/js/theme.test.ts が、この文を取り出して動かし、比べる） --}}
        <script data-theme-init>
            (function () {
                var stored = null;
                try { stored = localStorage.getItem('theme'); } catch (e) {}
                var dark = stored === 'dark';
                if (stored !== 'dark' && stored !== 'light') {
                    try { dark = matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
                }
                document.documentElement.classList.toggle('dark', dark);
            })();
        </script>
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        <x-inertia::head>
            <title>{{ config('app.name', 'ReLite') }}</title>
        </x-inertia::head>
    </head>
    <body class="antialiased">
        <x-inertia::app />
    </body>
</html>
