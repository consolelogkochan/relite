import { createInertiaApp } from '@inertiajs/react';

import { layoutFor } from '@/layouts';

// ページは @inertiajs/vite が resources/js/pages から解く。外枠はページの名前で2つから選ぶ（@/layouts）
createInertiaApp({
    layout: (name) => layoutFor(name),
});
