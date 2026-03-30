import { shallowRef, type ShallowRef } from 'vue';

import type { ManifestContent } from '@walde.ai/sdk/browser';

import type { Walde } from './context';

export class ManifestCache {
  private readonly manifest: ShallowRef<ManifestContent[] | null> = shallowRef(null);
  private promise: Promise<ManifestContent[]> | null = null;

  constructor(private readonly walde: Walde) {}

  load(): Promise<ManifestContent[]> {
    if (this.manifest.value) {
      return Promise.resolve(this.manifest.value);
    }
    if (!this.promise) {
      this.promise = this.resolveManifest();
    }
    return this.promise;
  }

  getRef(): ShallowRef<ManifestContent[] | null> {
    return this.manifest;
  }

  private async resolveManifest(): Promise<ManifestContent[]> {
    const result = await this.walde.contents().list().resolve();
    if (result.isErr()) {
      throw result.unwrapErr();
    }
    const contents = result.unwrap();
    this.manifest.value = contents;
    return contents;
  }
}
