import { detectAgentContext } from "./agent-context.js";
import { isNonInteractiveOrCI } from "./interactive.js";

export function shouldUseJsonErrors(): boolean {
	return isNonInteractiveOrCI() || detectAgentContext().isAgentic;
}
