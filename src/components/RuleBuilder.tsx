"use client";

import type { BuilderRole, RuleDraft } from "@/lib/rules/rule-builder";

interface RuleBuilderProps {
  venueId: string;
  roles: BuilderRole[];
  /** The venue's saved settings: the builder starts from them. */
  current: RuleDraft;
}

/**
 * Owner's rule builder (#32): pick a template, add plain-language sentences, watch the sample
 * shift preview, then Approve. Nothing is saved before Approve.
 */
export function RuleBuilder({ venueId, roles, current }: RuleBuilderProps): React.JSX.Element {
  void venueId;
  void roles;
  void current;
  return <div />;
}
