import { Bundle } from "../types";

declare global {
  // eslint-disable-next-line no-var
  var __medifly_bundle_store__: Map<string, Bundle> | undefined;
  // eslint-disable-next-line no-var
  var __medifly_job_bundles__: Map<string, Bundle[]> | undefined;
}

function getStore(): Map<string, Bundle> {
  if (!global.__medifly_bundle_store__) {
    global.__medifly_bundle_store__ = new Map();
  }
  return global.__medifly_bundle_store__;
}

function getJobStore(): Map<string, Bundle[]> {
  if (!global.__medifly_job_bundles__) {
    global.__medifly_job_bundles__ = new Map();
  }
  return global.__medifly_job_bundles__;
}

export function rememberBundle(bundle: Bundle) {
  getStore().set(bundle.id, bundle);
}

export function getBundle(bundleId: string): Bundle | undefined {
  return getStore().get(bundleId);
}

export function rememberJobBundles(jobId: string, bundles: Bundle[]) {
  getJobStore().set(jobId, bundles);
}

export function getJobBundles(jobId: string): Bundle[] {
  return getJobStore().get(jobId) ?? [];
}
