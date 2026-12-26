---
title: "00 — Strategy & Map"
tags:
  - az500
  - sc100
  - hub
  - moc
  - study-strategy
tier: hub
---

# AZ-500 ↔ SC-100 Unified Study Guide — Strategy & Map

This is the **vault hub**. It defines the single learning strategy that covers both certifications at once, the order to study in, and how the three content tiers fit together. Every note in the vault is linked from here.

> [!abstract] The core idea
> **AZ-500 operates the control; SC-100 designs and evaluates it.** Both exams cover the *same* Microsoft security surfaces (identity, network, data, compute, posture, SecOps, apps). Studying them separately means learning each surface twice. This guide teaches each surface **once**: the AZ-500 hands-on/operational skill first, then attaches the SC-100 architecture/design layer for the *same* concept as a small delta.

---

## The sequencing principle

**Interleave by shared concept, never by exam.** Each unit teaches the AZ-500 operational/engineering skill first, then attaches the SC-100 architecture/design layer for the SAME concept as a small delta — so SC-100 is learned as a *design extension of fresh hands-on knowledge* rather than as a separate second pass.

The chain is **dependency-ordered and ROI-weighted**:

1. **Identity is front-loaded** as the Zero Trust control plane and the universal prerequisite for every later unit.
2. The chain then follows the **natural exposure boundary**: the network perimeter, then the workloads inside it (data/storage/Key Vault, then compute/containers).
3. Next comes the **high-weight posture/governance layer** (Defender for Cloud — AZ-500's 30–35% domain) that observes and governs those workloads.
4. Then the **SecOps/SIEM/XDR/SOAR telemetry layer** that consumes signals from everything below.
5. Then the SC-100-centred **application and M365 data-protection domain**.
6. Finally, a **single capstone** covers the cross-cutting strategy synthesis (MCRA, CAF/WAF, Zero Trust/RaMP, landing zones, BCDR, DevSecOps) that integrates every prior unit.

SC-100 topics with no AZ-500 operational analog (Purview/Priva compliance, the M365 Defender suite, framework/strategy design) are **distributed onto their nearest conceptual host** rather than segregated into exam-sliced units — honoring interleave-by-concept. The one exception is the deliberately cross-cutting strategy layer, which is a legitimate synthesis concept of its own.

> [!note] Coverage guarantee
> Every AZ-500 (32) and SC-100 (36) topic in our map is assigned to exactly **one** unit. The topic titles are our own summaries; check your coverage against Microsoft's study guides for [AZ-500](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-500) and [SC-100](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-100). Each concept is reviewed exactly once.

---

## Total study time

**≈ 68 hours** of **interleaved review** for a learner who has used Sentinel and Defender before, rather than learning from scratch. A realistic range is 62–75 hours; 68 is the midpoint.

> [!tip] Calibrate to your background
> A candidate new to Azure **networking** or **containers** should budget toward the **75-hour** end. Prior hands-on experience with Sentinel and Defender XDR puts you toward the lower end for the SecOps unit specifically.

---

## The ordered unit map (AZ-500 ↔ SC-100 interleave + prereqs)

| # | Unit (note) | AZ-500 operates… | SC-100 designs/evaluates… | Prereqs |
|---|---|---|---|---|
| 1 | [[01-identity-access-foundations\|Unit 1 — Identity, Access & Privileged Access]] | RBAC, PIM, MFA, Conditional Access, app/service/managed identities, OAuth consent | Entra ID hybrid/multicloud, modern auth (CAE/risk/protected actions), external ID, enterprise access model, workload identities, CIEM, AD DS hardening | *(none — front-loaded)* |
| 2 | [[02-secure-networking\|Unit 2 — Secure Networking & Edge Protection]] | NSG/ASG, UDR, VNet peering/VPN/vWAN, Firewall, Private Link/Endpoints, App Gateway, Front Door, WAF, DDoS | Network-design evaluation; Entra Internet Access (SWG) + Entra Private Access (SSE) | Unit 1 |
| 3 | [[03-data-storage-keyvault\|Unit 3 — Data, Storage & Key Management]] | Storage access/SAS, soft-delete/immutable WORM, BYOK/CMK, TDE, Always Encrypted, DDM, Key Vault RBAC/rotation/backup | Secrets/keys/certs strategy, data discovery/classification, at-rest/in-transit encryption design, SQL/Synapse/Cosmos/Storage data security, Defender for Storage & Databases | Unit 1 |
| 4 | [[04-secure-compute-containers\|Unit 4 — Secure Compute, Containers & Endpoint Baselines]] | Bastion/JIT, disk encryption (ADE/host/confidential), AKS isolation+auth, ACI/ACA monitoring, ACR access | Server/endpoint/IoT/OT/container baselines, Windows LAPS, Defender for IoT (OT/ICS), Azure AI services security | Units 1, 2, 3 |
| 5 | [[05-posture-governance-defender-cloud\|Unit 5 — Posture, Governance, Multicloud & Compliance]] | Azure Policy, backup/asset controls, Defender for Cloud Secure Score/CSPM/CWPP, Defender for Servers/DVM/agentless, EASM, multicloud connectors, DevOps Security | Posture mgmt (MCSB, Exposure Mgmt attack paths), Arc hybrid/multicloud, EASM design, Azure Policy design, regulatory compliance, Purview & Priva | Units 2, 3, 4 |
| 6 | [[06-secops-siem-xdr-soar\|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]] | DCRs, Sentinel connectors/analytics rules/automation, Defender for Cloud alert ops + workflow automation | XDR+SIEM detection/response, centralized logging (Purview Audit), hybrid/multicloud monitoring, SOAR, IR/hunting/incident-mgmt workflows, MITRE ATT&CK coverage | Unit 5 |
| 7 | [[07-apps-m365-data-protection\|Unit 7 — Application, API & M365 Data Protection]] | APIM security configuration (the lone AZ-500 hook) | App-lifecycle/threat-modeling/WAF, API security design, M365 stack (Defender O365/MDCA/Intune/Purview/Copilot) | Units 2, 3, 5 |
| 8 | [[08-architecture-strategy-capstone\|Unit 8 — Capstone: Strategy & Resiliency]] | *(none)* | MCRA/MCSB, CAF/WAF, Zero Trust/RaMP, landing zones, BCDR/ransomware, DevSecOps | Units 1–7 |

> [!warning] One naming trap, two meanings of "WAF"
> In Units 2 and 7, **WAF** means **Web Application Firewall** (the L7 firewall — App Gateway / Front Door). In Unit 8 (strategy), **WAF** also means the **Well-Architected Framework**. Disambiguate from context.

---

## How to use this guide — the three tiers + Appendix

The notes come in **three progressive tiers**. Read them in order on a first pass; on later passes, drop down to the tier that matches your time and confidence.

### Tier 1 — Cheat Sheet
[[01-Cheat-Sheet|One page]] with no separate section for Units 2 and 5. Dense, table-heavy, exam-trap-focused **last-mile review**. Memorize-the-distinctions material: the two RBAC systems, PIM license/assignment shapes, the four disk-encryption options, analytics-rule types, framework deltas. Use the cheat sheet the **day before the exam** and for spaced repetition. It assumes you already understand the *why*.

### Tier 2 — High-ROI
[[02-High-ROI-Explanations|One page]] covering all eight units. The **understand-once-pass-both** layer. Each unit's 5–6 highest-weight concepts are taught with a **worked scenario**, then an explicit **AZ-500 (operate) vs SC-100 (design)** split. This is the tier that does the heavy lifting: master it and you answer the bulk of both exams. Start here if you have limited time and conceptual gaps.

### Tier 3 — Full Guide
One note per unit. **Complete, fact-checked coverage** of the unit's topics, end to end, with the operate↔architect throughline made explicit in a closing table. Read this for surfaces you're weak on or have not worked with. Where a concept belongs to another unit, it is **referenced by wiki link, not re-taught** — so the Full guides compose without duplication.

> [!tip] Suggested first-pass rhythm per unit
> 1. Skim the **Cheat Sheet** to see the shape of the unit.
> 2. Work the **High-ROI** scenarios until the operate/design split is automatic.
> 3. Read the **Full** guide for any topic the High-ROI tier didn't cover.
> 4. Return to the **Cheat Sheet** for spaced review.

### The Appendix
The [[Appendix — Cross-Reference & Exam Index]] is the connective tissue: the AZ-500↔SC-100 topic-to-unit index, the consolidated exam-trap/gotcha list, the currency-drift alerts (CIEM moved to Defender for Cloud; MMA retired; ADE retiring 2028; Azure-portal Sentinel retiring 2027), and the cross-unit concept map. Use it to check topic coverage and to find which unit hosts a given topic.

---

## All notes in this vault

**Hub**
- [[00-Strategy-and-Map]] *(this note)*

**All units on one page**
- [[01-Cheat-Sheet|Cheat Sheet]]
- [[02-High-ROI-Explanations|High-ROI Explanations]]

**Full guides**
- [[01-identity-access-foundations|Unit 1 — Identity, Access & Privileged Access]]
- [[02-secure-networking|Unit 2 — Secure Networking & Edge Protection]]
- [[03-data-storage-keyvault|Unit 3 — Data, Storage & Key Management]]
- [[04-secure-compute-containers|Unit 4 — Secure Compute, Containers & Endpoint Baselines]]
- [[05-posture-governance-defender-cloud|Unit 5 — Posture, Governance, Multicloud & Compliance]]
- [[06-secops-siem-xdr-soar|Unit 6 — Security Operations: Sentinel, Defender XDR, SOAR]]
- [[07-apps-m365-data-protection|Unit 7 — Application, API & M365 Data Protection]]
- [[08-architecture-strategy-capstone|Unit 8 — Capstone: Strategy & Resiliency]]

**Appendix**
- [[Appendix — Cross-Reference & Exam Index]]

---

## Alternative pacings

A few unit boundaries have defensible alternatives:

- **Identity granularity** — could be split into *foundations* (RBAC/MFA) vs *privileged-access/Zero-Trust* (PIM/CA/enterprise access model) for finer pacing without breaking dependency order.
- **Key Vault placement** — folded into Unit 3 (Data) here; a learner could isolate a standalone "crypto core" reused by storage/disk/database. Residual coupling: disk encryption lives in Unit 4 but Key Vault/CMK is taught in Unit 3, so Unit 4 lightly back-references it.
- **Posture sequencing** — placed *after* the workloads it governs (Unit 5). A design-first learner could front-load framework theory, but hands-on posture remediation still needs the workloads to exist.
- **Capstone pairing** — apps/M365 data (Unit 7) and strategy synthesis (Unit 8) are separate units; a learner may prefer to study them back to back.
- **Defender for Servers / EASM** — kept in Unit 5 (posture) with all Defender for Cloud plan enablement, so compute hardening (Unit 4) and its matching Defender-for-Servers protection are taught one unit apart.
