# Dashboard design audit

Audited the existing staff and mentee dashboards before changes using signed-in disposable fixtures at 1440 px and 390 px. The baseline sweep covered the staff overview, applications, members, programme and Teams, plus mentee overview, classes, calendar, resources, notifications and profile. Captures were reviewed alongside the route structure, actions and access checks.

| Area | Finding | Design decision |
| --- | --- | --- |
| Staff navigation | The sidebar has a strong visual identity. Its single flat list mixes the programme, enquiries and website publishing. Mentorship is labelled Applications even when staff are managing an enrolled member or class. | Preserve the sidebar shell, brand, dark palette, and amber selection. Group the same routes around staff tasks and label the programme accurately. |
| Staff overview | The first action prioritizes publishing an Insight. A substantial welcome banner and repeated actions push operational navigation down. | Put mentorship work first for administrators and keep content-first actions for editors. Condense the introductory space. |
| Mentorship administration | Applications, membership, programme content and Teams do not share local navigation. The application heading competes with several inline links and a plain count. The calendar leaves the programme tabs behind and the editor uses a generic title. | Add a persistent mentorship section menu. Give cohorts, classes, calendar, resources and announcements clear active destinations. Preserve forms and action semantics. |
| Application review | Repeated full-height cards force staff to scan contact, background and narrative fields before reaching later applicants. | Keep status and contact visible. Group candidate statements into labelled disclosure sections. |
| Mentee overview | A long email can fill the headline. Equal-weight boxes and an inline profile form compete with the next class. On mobile, stacked membership details push learning below the first screen. | Use a short display name where available. Lead with the next class, then the schedule and announcements. Summarize membership together and keep account editing on My profile. |
| Mentee navigation | Each route repeats an unframed row of links, with inconsistent page widths and no stable workspace context. | Use one workspace across all seven member destinations, with a desktop rail and touch-friendly mobile navigation. Group learning and account destinations and make the active route explicit. |
| State and accessibility | The existing access checks correctly protect inactive accounts. Empty programme sections use generic plain text. | Retain existing server authorization and invitation flows. Use specific empty states, semantic regions, visible keyboard focus and proper active links. |
| Lower-priority issues | Admin uses a static portrait across staff accounts. Large, populated calendar and queue layouts merit a separate data-density review. | Preserve the current staff shell in this change. Keep work focused on navigation, hierarchy and the existing mentorship flows. |

No data contract or deployment change is required for the redesign.
