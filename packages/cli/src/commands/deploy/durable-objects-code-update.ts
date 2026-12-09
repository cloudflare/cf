// Kept in sync with `cf workers deployments create` by a metadata drift test.
export const durableObjectsCodeUpdateModes = ["immediate", "deferred"] as const;

export const durableObjectsCodeUpdateModeDescription =
	"How to apply Durable Object code updates. `immediate` resets active objects and applies the new code right away. `deferred` lets active objects keep running their current code until they hibernate or the maximum delay passes.";

export const durableObjectsCodeUpdateMaxDelayDescription =
	"Maximum number of seconds, up to 86400, that an active Durable Object can keep running its current code before it resets and adopts the new code. Only valid with `deferred`. When omitted, the default maximum delay applies.";
