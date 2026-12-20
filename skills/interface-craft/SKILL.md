---
name: interface-craft
description: Design, implement, and verify polished, accessible, responsive user interfaces and interactive product experiences.
---

# Interface craft

Apply this workflow for UI implementation or redesign; follow existing product conventions and the user's requested style. Adapt to the platform and task rather than applying a generic template.

1. Inspect the existing UI, stack, assets, content, and interaction patterns. Identify audience, core task, constraints, and the primary user journey. Decide visual hierarchy, typography, spacing, color, and interaction states before implementation. Use real content when possible; do not invent claims or imply placeholder actions work.
2. Build a coherent, distinctive, content-driven layout. Reuse project components and tokens where appropriate. Make controls functional and include loading, empty, success, validation, and error states when relevant. Handle long text, localization, overflow, narrow screens, and zoom. Keep motion purposeful and respect reduced-motion preferences.
3. Use semantic controls and labels, visible keyboard focus, logical navigation, sufficient contrast, usable pointer targets, and accessible feedback. Test keyboard flows and accessible names, not just colors or automated scores. Provide alternatives to drag-only interactions when applicable. WCAG criteria have exceptions; do not claim conformance without an appropriate audit.
4. Exercise the actual application when tools and permissions allow: test representative small and large viewports, primary interactions, navigation, failures, console errors, and screenshots. Fix observed regressions. Run relevant project tests and accessibility checks; automated checks do not replace manual and assistive-technology testing.
5. For web performance, measure before optimizing. Distinguish lab results from real-user data; LCP, INP, and CLS are useful signals when applicable. Avoid unnecessary dependencies and layout shifts. Report what was run, what was visually inspected, and what remains unverified.
