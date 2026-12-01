/** Browser half: a real settings.section page for the heterogeneous router. */
import * as React from 'react';
import { type PluginConfig } from '../config.js';
interface ConfigFormSnapshot<T> {
    status: 'loading' | 'ready' | 'unavailable';
    value: T | undefined;
    revision: number | undefined;
    writable: boolean;
}
interface ConfigForm<T> {
    getSnapshot(): ConfigFormSnapshot<T>;
    subscribe(listener: () => void): () => void;
    mutate(ops: readonly {
        op: 'set';
        path: string[];
        value: unknown;
    }[], expectedRevision?: number): Promise<boolean>;
}
/** Settings section body. */
declare function RouterSettings(props: {
    form: ConfigForm<PluginConfig>;
}): React.ReactElement;
/** Client module exports expected by the DSH module loader. */
export declare const name = "hetero-model-router-client";
export declare const inject: string[];
export declare function apply(ctx: unknown): void;
export { RouterSettings };
//# sourceMappingURL=index.d.ts.map