# Merge-gate re-approval after a blocking review

## Rule

A later `COMMENT` review does **not** clear an earlier `REQUEST_CHANGES` verdict. A pull request remains blocked until its blocking review is explicitly resolved.

## Recovery

After addressing the requested changes, use one of these paths:

1. Dismiss the blocking review when dismissal is appropriate and authorized.
2. Obtain a fresh `APPROVE` review after the requested changes are resolved.

Do not treat a later `COMMENT` as re-approval or as evidence that the merge gate has been cleared.

## Recorded examples

The review/merge records show the same rule at these heads:

| Pull request | Head SHA | Recorded outcome |
| --- | --- | --- |
| #3631 | `8265d7f2` | A standing `REQUEST_CHANGES` remained after a later `COMMENT`. |
| #3633 | `f1f0b7fa` | A standing `REQUEST_CHANGES` remained after a later `COMMENT`. |
| #3709 | `598db334` | A standing `REQUEST_CHANGES` remained after a later `COMMENT`. |

These examples describe review-state handling only; they do not change merge-gate behavior or CI.
