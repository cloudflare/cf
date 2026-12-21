const pendingRequests = new Set<Promise<void>>();
let commandReported = false;
const loadedFileOptions = new Set<string>();

export function trackTelemetryDispatch(request: Promise<void> | void): void {
	if (!request) {
		return;
	}
	const tracked = request.finally(() => pendingRequests.delete(tracked));
	pendingRequests.add(tracked);
}

export function allTelemetryDispatchesSettled(): Promise<void> {
	return Promise.allSettled(pendingRequests).then(() => undefined);
}

export function beginTelemetryRun(): void {
	commandReported = false;
	loadedFileOptions.clear();
}

export function markFileOptionsLoaded(names: Iterable<string>): void {
	for (const name of names) {
		loadedFileOptions.add(name);
	}
}

export function wasFileOptionLoaded(name: string): boolean {
	return loadedFileOptions.has(name);
}

export function markCommandReported(): void {
	commandReported = true;
}

export function wasCommandReported(): boolean {
	return commandReported;
}

export function __resetTelemetryLifecycleForTests(): void {
	beginTelemetryRun();
	pendingRequests.clear();
}
