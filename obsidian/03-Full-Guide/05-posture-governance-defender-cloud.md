---
title: "Unit 5 — Posture, Governance, Compliance & Multicloud"
aliases:
  - "05-posture-governance-compliance"
  - "60-Posture-Governance-Compliance"
  - "Unit 5 — Posture, Governance, Multicloud & Compliance"
  - "Posture, Governance, Multicloud & Compliance — Full Guide"
  - "Posture, Governance, Compliance & Multicloud — Full Guide"
tags: [az500, sc100, full-guide, posture, governance, defender-for-cloud, azure-policy, secure-score, cspm, cwpp, arc, easm, msem, purview, priva, compliance, multicloud, study-guide]
tier: full
unit: 5
prereqs: [secure-networking, data-storage-keyvault, secure-compute-containers]
---

# Unit 5 — Posture, Governance, Compliance & Multicloud (Azure Policy, Defender for Cloud, Secure Score, Arc, Purview/Priva)

> **Unit 5 of 8.** Medium-depth worked examples: [[02-High-ROI-Explanations#Unit 5 — Posture, Governance, Compliance & Multicloud|High-ROI · Unit 5]] · Quick reference: [[01-Cheat-Sheet]] · Dates, control-weights & glossary: [[99-Appendix]]
>
> **Prerequisites (the workloads this unit governs):** [[02-secure-networking]] · [[03-data-storage-keyvault]] · [[04-secure-compute-containers]]
>
> **The defining pattern:** *AZ-500 turns the posture knobs (enable plans, write policies, remediate recommendations); SC-100 decides which knobs must exist and why (CSPM/CWPP architecture, multicloud/Arc integration, regulatory translation, exposure-driven prioritization).*

This is **AZ-500's single largest domain (part of the ~30–35% Defender/Sentinel slice)** and the posture backbone SC-100 builds its multicloud CSPM, Azure Arc, Security Exposure Management and regulatory-compliance design onto. It deliberately sits *after* the workloads it observes: **you cannot assess the posture of a VM, storage account, or AKS cluster that does not yet exist.** Two engines anchor everything here — **Azure Policy** (the enforcement/assessment substrate) and **Microsoft Defender for Cloud** (CSPM posture + CWPP workload protection) — with **Azure Arc** extending both to hybrid/multicloud, **Security Exposure Management (MSEM)** prioritizing by attack path, and **Purview/Priva** rolling it up into compliance and privacy governance.

> [!info] Cheat-sheet note
> The [[01-Cheat-Sheet]] interleaves posture facts into other sections (Defender plans appear under Data and Compute) and does **not** carry a dedicated "Posture" heading, so the cheat-sheet link above points to the whole note rather than a section anchor. Use this full guide as the primary posture reference.

> [!abstract] The one sentence that unifies the unit
> *Regulatory standards in Defender for Cloud are **implemented as Azure Policy initiatives**, **MCSB** is the default one, recommendations are policy-backed assessments, **secure score** measures their remediation, **Arc** extends all of it across clouds, **MSEM** prioritizes it by attack path, and **Purview/Priva** roll it up into compliance and privacy governance.*

---

## Part A — Azure Policy (the governance substrate)

Azure Policy is the engine that evaluates resources against rules and acts on them. It is *distinct* from Azure RBAC: **RBAC controls who can do an action; Policy controls what configuration state is allowed**, regardless of who. Even an **Owner** is blocked from creating a non-compliant resource by a `deny` policy. The two compose to give full governance.

### A.1 Objects: definition → initiative → assignment → scope

- **Policy definition** — a single rule in JSON: an `if` condition (a logical evaluation over resource fields/aliases) and a single **effect**. Built-in (e.g. "Allowed locations" with a `deny` effect) or custom.
- **Initiative (policy set)** — a *group* of policy definitions assigned and tracked together to serve one compliance goal. **Every regulatory standard in Defender for Cloud is implemented as an initiative**, and **MCSB is the default built-in initiative.** Assign the initiative once instead of dozens of policies.
- **Assignment** — binds a definition or initiative to a **scope** (management group → subscription → resource group), inheriting downward. Supports **exclusions** (carve out a child scope) and **parameters** (reuse one definition with different values — e.g. parameterize the `effect` so one definition is `audit` in dev and `deny` in prod).

> [!warning] Scope nuance (tested)
> Although you can **assign** at the management-group level, Policy **only evaluates resources at the subscription and resource-group level**. A management-group assignment still resolves to per-subscription/RG evaluation. ([Policy overview](https://learn.microsoft.com/azure/governance/policy/overview#getting-started))

### A.2 Effects and evaluation order

**Order of evaluation:** `disabled → append / modify → deny → audit → manual → auditIfNotExists → deployIfNotExists → denyAction`. ([Effect basics — order of evaluation](https://learn.microsoft.com/azure/governance/policy/concepts/effect-basics#order-of-evaluation))

| Effect | What it does | Needs managed identity? | Exam tell |
|---|---|---|---|
| `disabled` | Short-circuits evaluation (test/stage) | No | turn a policy off |
| `append` / `modify` | Adds or changes resource properties on the request; `modify` supports remediation and is used for tags/properties | `modify` = **yes** | "auto-add a tag", remediable |
| `deny` | Rejects the create/update request outright (evaluated **before** `audit` so a bad resource isn't double-logged) | No | "prevent non-compliant resources" |
| `audit` | Flags non-compliance without blocking — **the safe first choice** | No | "report but don't enforce" |
| `manual` | Self-attested compliance for controls Policy can't evaluate automatically | No | governance/attestation controls |
| `auditIfNotExists` (AINE) | Audits when a related **child or extension** resource is missing | No | "flag VMs lacking an extension" |
| `deployIfNotExists` (DINE) | Deploys a remediation ARM template when a related resource is missing | **Yes** | "auto-configure logging/monitoring" |
| `denyAction` | Blocks a specific **operation** (notably resource **deletion**) | No | "prevent deletion of X" |

**Interchangeability guidance** (useful for elimination on the exam): `audit`/`deny`/`modify` are often interchangeable for a "report vs block vs fix" choice; `auditIfNotExists`/`deployIfNotExists` are often interchangeable; `manual` and `disabled` are special cases.

### A.3 Remediation & identity

- **DINE** and `modify` need a **managed identity** (system- or user-assigned) on the assignment. The MI must hold a role sufficient to create/update the targets (e.g. **Contributor**). Forgetting the role grant is why remediation silently fails.
- **New/updated** resources matching a DINE/modify assignment are remediated **automatically**; **existing** non-compliant resources require an explicit **remediation task**, which deploys the template/operations across selected resources (with failure thresholds and parallel-deployment counts). Azure deletes remediation-task resources 60 days after last modification. ([Remediation structure](https://learn.microsoft.com/azure/governance/policy/concepts/remediation-structure))
- **RBAC for Policy:** **Resource Policy Contributor** covers most Policy operations; **User Access Administrator** is needed to *assign* a DINE/modify policy because the assignment grants the MI a role; plain **Contributor** can trigger remediation but **cannot create definitions or assignments**. ([Policy overview — getting started](https://learn.microsoft.com/azure/governance/policy/overview#getting-started))

### A.4 Safe deployment

Best practice: assign new enforcement policies as **`audit` (or `auditIfNotExists`) first**, observe the impact on the compliance dashboard, then graduate to `deny`/DINE using resource selectors and effect overrides, rolling out tier-by-tier (region by region). This prevents an enforcement policy from breaking existing automation. ([Policy overview](https://learn.microsoft.com/azure/governance/policy/overview#getting-started))

> [!tip] AZ-500 ↔ SC-100 split (Azure Policy)
> **AZ-500 (operate):** author and read policies and initiatives — pick the right effect, scope it, build the remediation task (and its MI), read the compliance dashboard. **SC-100 (architect):** turn security and compliance needs into a policy architecture — design the management-group-level guardrail strategy (`audit→deny` safe rollout, DINE for landing-zone auto-hardening, parameterization for environment tiers), and map a regulation to an initiative inside [[08-architecture-strategy-capstone|Azure landing zones]].

---

## Part B — Defender for Cloud: CSPM & Secure Score

Microsoft Defender for Cloud splits cleanly into two halves you must never conflate:

- **CSPM (posture)** — *Are my resources configured securely?* Recommendations, **secure score**, asset inventory, attack paths. Foundational tier is free; a paid **Defender CSPM** plan adds advanced posture.
- **CWPP (workload protection)** — *Is this running resource under attack?* Per-resource-type Defender plans (Servers, Databases, Storage, …) generating runtime threat alerts. (Part C.)

### B.1 CSPM tiers — Foundational (free) vs Defender CSPM (paid)

Enabling Defender for Cloud on a subscription **automatically turns on Foundational CSPM at no cost.**

| Capability | Foundational CSPM (free) | Defender CSPM (paid) |
|---|---|---|
| Continuous assessment, security recommendations | Yes | Yes |
| **Secure score** + MCSB assessment | Yes | Yes |
| Asset **Inventory** (Azure + Arc + AWS/GCP) | Yes | Yes |
| Multicloud (AWS/GCP) agentless CSPM recommendations | Yes | Yes |
| Basic DevOps posture | Yes | Yes |
| **Attack path analysis** | — | **Yes** |
| **Cloud security graph + Cloud Security Explorer** (KQL) | — | **Yes** |
| **Custom recommendations & custom standards (KQL)** | — | **Yes** |
| **Agentless scanning** for machines | — | **Yes** |
| Data-aware security posture (DSPM), governance rules | — | **Yes** |
| EASM integration | — | **Yes** |

> [!important] Custom standards/recommendations require Defender CSPM
> Authoring **custom recommendations** (KQL assessment logic) and **custom standards** requires the **Defender CSPM** plan; a custom recommendation lives in a custom standard, surfaces alongside built-ins in the Regulatory Compliance dashboard, and contributes to posture. Custom recommendations are available for all clouds when Defender CSPM is enabled. ([Security policy concept](https://learn.microsoft.com/azure/defender-for-cloud/security-policy-concept#security-recommendations))

### B.2 MCSB — the default benchmark

The **Microsoft cloud security benchmark (MCSB)** is auto-assigned on enabling Defender for Cloud and begins assessing in-scope resources immediately — it is the basis for the (classic) secure score, and **only built-in MCSB recommendations affect that score.** MCSB is a prescriptive, **cloud-agnostic** control set (Azure + AWS + GCP) mapped to CIS, NIST SP 800-53 and PCI-DSS. **MCSB v2 (preview)** introduces an **Artificial Intelligence Security** domain with **seven recommendations** and **over 420 Azure Policy built-in definitions**; enable it from the Regulatory Compliance dashboard. ([MCSB introduction](https://learn.microsoft.com/security/benchmark/azure/introduction))

### B.3 Secure Score — two distinct models (the #1 distractor)

There are **two** secure scores, and exam questions hinge on telling them apart.

**Classic Secure Score (Azure portal):**

- Aggregates findings into a **percentage** of a maximum. **Recalculated every 8 hours** per subscription and per AWS/GCP cloud connector. ([Secure score calculation](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls#calculation-of-the-secure-score))
- Recommendations are grouped into **security controls**; a control awards points **only when *all* of its recommendations are healthy for *all* resources**. Partial fixes inside a control don't move the needle.
- Equation: `score per resource = max score / (healthy + unhealthy)`; `current score = score per resource × healthy resources`. Example: control max 6, 78 resources, 4 healthy → 6/78 × 4 = **0.31**. ([Score calculation equations](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls#score-calculation-equations))
- **Only built-in MCSB recommendations** affect the score; recommendations flagged **Preview are excluded**; **risk prioritization does not affect** the classic score. ([Secure score & security controls](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls))

**Classic control weights (high-yield — memorize the top tier):**

| Control | Max weight |
|---|---|
| Enable MFA | **10** |
| Secure management ports | **8** |
| Apply system updates | 6 |
| Remediate vulnerabilities | 6 |
| Remediate security configurations | 4 |
| Manage access and permissions | 4 |
| Enable encryption at rest | 4 |
| Encrypt data in transit | 4 |
| Restrict unauthorized network access | 4 |
| Apply adaptive application control | 3 |
| Protect applications against DDoS | 2 |
| Enable endpoint protection | 2 |
| Enable auditing and logging | 1 |
| Enable enhanced security features | 0 |
| Implement security best practices | 0 |

([Secure score controls table](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls#secure-score-controls))

**Cloud Secure Score / risk-based (Defender portal):**

- Range **0–100**. Calculated from open recommendations weighted by **recommendation risk level** × **asset risk factors** (internet exposure, data sensitivity) × **asset criticality** (likelihood and impact). Enables smarter prioritization — fixing a high-risk recommendation on an internet-facing, business-critical VM moves the score more than fixing a low-risk one on an isolated dev box. ([Cloud secure score formula](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls#cloud-secure-score-formula))
- A **different model** from the classic score — distinct calculation and values. **Never average or equate them.** It sits within the unified Microsoft Secure Score experience (note the family: **Microsoft Secure Score** for identity/Entra; **Exposure/Device score** for Defender for Endpoint; **Cloud Secure Score** for Defender for Cloud/multicloud).

**Improving the score:** **Fix** (bulk remediation), **Enforce** (auto-deploy a policy on non-compliant new resources), **Deny** (block non-compliant new resources). ([Improve a secure score](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls#improve-a-secure-score))

> [!warning] Two different "Secure Scores"
> **Defender for Cloud Secure Score** = posture of **Azure / multicloud resources**. The **Microsoft Secure Score** in the Defender portal measures **M365 productivity-workload** posture (identity, devices, apps) and is owned by the [[07-apps-m365-data-protection|apps & M365 unit]]. When SC-100 says Secure Score inside *this* posture context, it means the **Defender for Cloud** score; the M365 score is a separate topic in the apps & M365 unit. Read which estate the question is about.

### B.4 Inventory & asset management

The **asset inventory** is the single searchable view of all monitored resources (Azure + Arc + AWS/GCP), filterable/sortable, with **software inventory** (via MDVM). It is the backbone of asset-management controls and of **governance rules** (Defender CSPM) that assign remediation **owners** and **due dates** so posture work is tracked like a ticket.

> [!tip] AZ-500 ↔ SC-100 split (Secure Score / Inventory)
> **AZ-500 (operate):** work the recommendation list to lift the score, and use Inventory to see what you own. **SC-100 (architect):** judge posture from Defender for Cloud (MCSB included) and Secure Score — reason with the risk-based/criticality model for prioritization; drive remediation accountability via governance rules.

---

## Part C — CWPP: workload protection plans

Enable per-plan under **Environment settings → Defender plans**. The plan set: **Servers, Databases, Storage, Containers, App Service, Key Vault, Resource Manager, APIs** (plus legacy DNS). Alerts surface in Defender for Cloud and export to **Microsoft Sentinel** ([[06-secops-siem-xdr-soar|SecOps unit]]). This unit configures **Servers, Databases, Storage** in depth; Containers is taught in [[04-secure-compute-containers]] and Key Vault config in [[03-data-storage-keyvault]].

### C.1 Defender for Servers — Plan 1 vs Plan 2

Defender for Servers protects Windows/Linux machines across Azure, AWS, GCP and on-prem. It **no longer uses the Log Analytics agent or Azure Monitor Agent** for most features — agentless machine scanning and the **Defender for Endpoint integration** replace those agents. ([Defender for Servers overview](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-servers-overview))

| | **Plan 1** | **Plan 2** (superset) |
|---|---|---|
| Core | **Defender for Endpoint (EDR)** integration, auto-provisioned; **agent-based** vulnerability assessment (via the MDE sensor) | Everything in Plan 1 **plus** the below |
| **Agentless machine scanning** | — | **Yes** — software inventory, vulnerability assessment, **malware scanning**, **secrets scanning**, EDR-config assessment |
| Premium **MDVM** features | — | **Yes** — certificate/baseline assessment, vulnerable-app blocking |
| **Just-in-time (JIT) VM access** | — | **Yes** |
| **File Integrity Monitoring (FIM)** | — | **Yes** (not on by default) |
| OS misconfiguration vs MCSB compute baseline, OS update assessment | — | **Yes** |
| Regulatory compliance assessment, free 500 MB/day data benefit, network map | — | **Yes** |

([Select a Defender for Servers plan](https://learn.microsoft.com/azure/defender-for-cloud/plan-defender-for-servers-select-plan))

- **Agentless scanning** takes a point-in-time **snapshot of the VM disk** and scans it out-of-band — **no installed agent, no network connectivity required, no performance impact**, but **not real-time** (refreshes periodically). It is **on by default** when Defender for Servers **Plan 2** *or* the **Defender CSPM** plan is enabled. ([Agentless data collection](https://learn.microsoft.com/azure/defender-for-cloud/concept-agentless-data-collection))
- **Agentless VA = Plan 2 only**; **agent-based VA** (via the Defender for Endpoint sensor) is available in **Plan 1 and Plan 2**. ([Auto-deploy VA](https://learn.microsoft.com/azure/defender-for-cloud/auto-deploy-vulnerability-assessment)) **Agentless malware scanning** is Plan 2 with agentless scanning enabled. ([Agentless malware scanning](https://learn.microsoft.com/azure/defender-for-cloud/agentless-malware-scanning))
- **MDVM (Microsoft Defender Vulnerability Management)** is the integrated scanning engine, **enabled by default** when Defender for Servers is enabled. **BYOL** (Qualys/Rapid7) remains an option. Permissions: **Owner** at the resource-group level to deploy the scanner; **Security Reader** to view findings. ([Deploy MDVM](https://learn.microsoft.com/azure/defender-for-cloud/deploy-vulnerability-assessment-defender-vulnerability-management))

> [!tip] AZ-500 ↔ SC-100 split (Defender for Servers)
> **AZ-500 (operate):** the Servers plan in practice — flip it on, choose Plan 2 for agentless + JIT + FIM + compliance, run remediation. **SC-100 (architect):** pick the protection plan — recommend Plan 1 vs Plan 2 from the requirement (EDR-only and cost-sensitive → P1; full posture + JIT + FIM + compliance, or agent-forbidden latency-sensitive VMs that still need malware/VA → P2 agentless), and extend across hybrid/multicloud via Arc.

### C.2 Defender for Databases

Family covering: **Azure SQL Database**, **SQL Servers on machines** (Azure VM or **Arc**-enabled, including AWS/GCP), **open-source relational DBs** (MySQL/PostgreSQL/MariaDB), and **Azure Cosmos DB**. Provides **vulnerability assessment** (SQL) and **threat protection** (SQL injection, anomalous access, brute force). SQL-on-machines requires the **Arc agent** plus AMA and auto-discovery/registration; on-premises and multicloud SQL servers **must be onboarded as Azure Arc-enabled VMs**, and deploying the plan needs **Subscription Owner**. ([Defender for SQL on machines](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-sql-on-machines-overview)) The data-protection *design* for these stores lives in [[03-data-storage-keyvault]].

### C.3 Defender for Storage

Protects storage accounts with **malware scanning** (Defender Antivirus, on-upload, an add-on), **sensitive data threat detection**, and **activity/anomaly alerts** (unusual access, data-exfiltration patterns). Agentless — no resource logs required. Enable **per-subscription** (recommended — auto-covers new accounts) or per-storage-account.

> [!info] Enable plans wholesale vs surgically
> Plans toggle independently per subscription under **Environment settings → Defender plans**. Best practice: enable at subscription scope for auto-coverage, then exclude or down-tier specific resources for cost. Azure built-in policies (`Configure Microsoft Defender for X to be enabled`) enforce plan enablement org-wide via a management-group assignment.

> [!tip] AZ-500 ↔ SC-100 split (CWPP)
> **AZ-500 (operate):** turn on the Servers, Databases and Storage plans; run agentless scanning and MDVM. **SC-100 (architect):** pick the protection plan — choose P1 vs P2 by agent tolerance/performance/feature need; decide which DB/Storage plans cover the data design ([[03-data-storage-keyvault]]).

---

## Part D — Multicloud & hybrid (AWS, GCP, Azure Arc)

### D.1 Connectors

Add via **Environment settings → Add environment**. **AWS** uses a **CloudFormation** template; **GCP** uses a **Terraform/gcloud** script. Connectors deliver CSPM recommendations and can enable CWPP plans (Servers, Containers, SQL) on AWS/GCP. They **auto-provision the Azure Arc agent** (via AWS SSM / GCP OS-config agent) so the workloads become Azure resources. ([Onboard AWS](https://learn.microsoft.com/azure/defender-for-cloud/quickstart-onboard-aws) · [Onboard GCP](https://learn.microsoft.com/azure/defender-for-cloud/quickstart-onboard-gcp))

### D.2 Azure Arc — the hybrid keystone

**Azure Arc-enabled servers** install the **Connected Machine agent**, making a non-Azure/on-prem machine a **first-class Azure resource** with an Azure Resource Manager ID. Consequences:

- **Azure Policy** (including machine configuration / guest config) applies.
- **Defender for Cloud** assesses it and protects it with **Defender for Servers**.
- **MDVM** scans it; it appears in **Inventory** and contributes to the **secure score**.

On-premises (and Azure VMware Solution) machines onboard directly as Arc; **AWS/GCP machines onboard automatically through the connectors.** (On-prem machines can alternatively onboard directly via the MDE agent, but Arc is recommended for full functionality — some premium P2 features beyond P1 depend on it.) Once connected to a subscription with Defender for Servers enabled, an Arc machine appears in Defender for Cloud like any other Azure resource. ([Onboard machines](https://learn.microsoft.com/azure/defender-for-cloud/quickstart-onboard-machines) · [Azure Arc overview](https://learn.microsoft.com/azure/azure-arc/overview))

### D.3 Default standards & freshness

- Azure subscriptions → **MCSB**.
- AWS accounts → **AWS Foundational Security Best Practices** (CIS, PCI-DSS also available).
- GCP projects → **GCP Default** (CIS, ISO 27001, NIST SP 800-53, PCI-DSS also available).
- **AWS/GCP compliance monitoring freshness = every 4 hours.** ([Determine compliance requirements (multicloud)](https://learn.microsoft.com/azure/defender-for-cloud/plan-multicloud-security-determine-compliance-requirements))

> [!tip] AZ-500 ↔ SC-100 split (multicloud/Arc)
> **AZ-500 (operate):** add the AWS and GCP connectors and Arc-connect on-premises machines. **SC-100 (architect):** unify those estates with Azure Arc and plan one posture-management approach. The design pattern: **Arc-enable the estate → apply Policy guardrails → enable Defender plans → flow telemetry into Log Analytics / Sentinel** ([[06-secops-siem-xdr-soar]]). Arc is the canonical answer for **one posture pane across clouds**.

---

## Part E — Compliance, standards & translation

### E.1 The Regulatory Compliance dashboard

Manage compliance standards for Azure/AWS/GCP. Standards are **Azure Policy initiatives** evaluated continuously; the dashboard shows **% passing controls** per control with drill-down to the failing resources and remediation guidance. Assigning a standard needs **Owner or Policy Contributor**. ([Assign regulatory compliance standards](https://learn.microsoft.com/azure/defender-for-cloud/assign-regulatory-compliance-standards))

> [!note] Grayed-out controls
> Some controls in the dashboard are **grayed out** because they have **no Defender for Cloud assessment** associated — they are procedure/process-related or are the **platform's responsibility** under shared responsibility, and may be attested via the `manual` Policy effect. ([Regulatory compliance FAQ](https://learn.microsoft.com/azure/defender-for-cloud/faq-regulatory-compliance#what-standards-are-supported-in-the-compliance-dashboard))

### E.2 Adding & customizing standards

- **Add built-in standards** (PCI DSS v4, ISO 27001, NIST SP 800-53, SOC 2, CIS, FedRAMP, regional frameworks): requires **at least one paid plan** — specifically, onboard any Defender plan **except Defender for Servers Plan 1 or Defender for API Plan 1** — plus **Owner or Policy Contributor**. A standard with **no in-scope assessed resources won't display.** Assign at the highest applicable scope (MG / AWS management account / GCP org) to aggregate. ([Regulatory compliance dashboard](https://learn.microsoft.com/azure/defender-for-cloud/regulatory-compliance-dashboard))
- **Custom standards & custom recommendations** (KQL assessment logic) require the **Defender CSPM** plan. A custom recommendation lives in a custom standard, surfaces alongside built-ins, and contributes to posture. ([Security policy concept](https://learn.microsoft.com/azure/defender-for-cloud/security-policy-concept#security-recommendations))

### E.3 Translating compliance into controls (SC-100)

The SC-100 design skill of turning regulations into controls is the human side of E.1 — turn a regulatory clause into concrete Microsoft controls and a validation method:

1. **Map the requirement** to a benchmark control (the MCSB → CIS/NIST/PCI cross-walk does most of this for you).
2. **Select the implementing control** — e.g. "encrypt data at rest with customer keys" → CMK + Disk Encryption Set / TDE BYOK (from [[03-data-storage-keyvault]]); "MFA for admins" → Conditional Access (from [[01-identity-access-foundations]]).
3. **Enforce** via an Azure Policy initiative (`audit`/`deny`/DINE).
4. **Validate** continuously via the Regulatory Compliance dashboard + secure score, and **evidence** it via compliance reports and **Purview Compliance Manager** improvement actions.

### E.4 Purview & Priva — the SC-100-only governance layer

> [!important] Scope boundary — don't double-teach Purview
> **This unit** owns Purview *for compliance and regulatory translation* (Compliance Manager) and **Priva** for privacy. **Purview for M365 data protection** (sensitivity labels, DLP, IRM, eDiscovery) is the [[07-apps-m365-data-protection|apps & M365 unit]]; **Purview data discovery & classification for Azure data stores** lives in [[03-data-storage-keyvault]]. Here the question is *"how do I prove and govern compliance,"* not *"how do I label and protect a file."*

**Microsoft Purview Compliance Manager** — the centerpiece of a Purview compliance design:

- A **risk-based compliance score** rolled up from **improvement actions** — discrete, assignable tasks (with test status, evidence upload, and owner) mapped to controls.
- **Prebuilt assessment templates** for industry and regional standards (GDPR, HIPAA, ISO 27001, NIST, SOC 2, regional laws), each decomposing a regulation into **Microsoft-managed controls** (evidenced for you) and **customer-managed controls** (your tasks). ([Purview service description — Compliance Manager](https://learn.microsoft.com/office365/servicedescriptions/microsoft-365-service-descriptions/microsoft-365-tenantlevel-services-licensing-guidance/microsoft-purview-service-description#microsoft-purview-compliance-manager))
- **Defender for Cloud compliance data flows automatically into Compliance Manager**, including standards monitoring **AWS and GCP** — one compliance view across the digital estate. ([Regulatory compliance dashboard](https://learn.microsoft.com/azure/defender-for-cloud/regulatory-compliance-dashboard))

The division of labor: **Defender for Cloud validates the technical posture of Azure/multicloud resources; Compliance Manager governs the broader organizational/M365 compliance program** (including non-technical controls). A complete SC-100 compliance design usually names **both**.

**Microsoft Priva** — the **privacy-operations** suite behind privacy designs:

- **Privacy Risk Management** — customizable policies that detect privacy risks: **data overexposure**, risky **data transfers**, and **data minimization** / over-retention, with admin/data-owner alerting and remediation. The core "reduce privacy risk" control.
- **Subject Rights Requests (SRR)** — automate and scale **DSR/DSAR** fulfillment: find a data subject's personal data across **Exchange, SharePoint, OneDrive and Teams** (and beyond M365), review, redact, and produce — with a repeatable workflow.
- **Consent Management** — capture and honor user consent preferences across platforms.
- **Tracker Scanning** — detect and categorize website tracking technologies (cookie/consent compliance).
- **Privacy Assessments (preview)** — automate documentation of how personal data is used across business processes.

Priva integrates with Compliance Manager — **completing a Priva action (e.g. setting up a Privacy Risk Management policy) can earn points toward Compliance Manager assessment completion and the compliance score** — and complements Purview DLP. ([Priva data privacy solutions](https://learn.microsoft.com/training/paths/priva-data-privacy-solutions/) · [How Priva works with Purview](https://learn.microsoft.com/privacy/priva/priva-setup#how-priva-works-with-microsoft-purview-risk-and-compliance-solutions))

> [!tip] AZ-500 ↔ SC-100 split (compliance / Purview / Priva)
> **AZ-500 (operate):** check frameworks and manage built-in or custom standards in Defender for Cloud. **SC-100 (architect):** confirm regulatory alignment, map regulations to controls, and plan compliance (Purview) and privacy (Priva). Purview/Priva are **SC-100-only** (no AZ-500 operate analog) — match a requirement to the right solution ("respond to deletion requests at scale" → Priva SRR; "prove HIPAA to an auditor" → Purview Compliance Manager + Defender for Cloud regulatory dashboard; "stop personal-data over-sharing" → Priva Privacy Risk Management).

---

## Part F — DevOps Security (code-to-cloud)

Defender for Cloud **DevOps Security** connects **GitHub, Azure DevOps, and GitLab** for unified posture across repos, pipelines, IaC and container images. Available in **Foundational CSPM (free)** and **Defender CSPM**. ([DevOps posture management overview](https://learn.microsoft.com/azure/defender-for-cloud/concept-devops-environment-posture-management-overview))

- **DevOps posture management** scanners (Azure DevOps / GitHub) run **every 24 hours** across builds, secure files, variable groups, service connections, organizations, repositories — finding misconfigurations and weak access controls.
- **Agentless code scanning (preview):** no pipeline changes — the connector scans code, dependencies (SBOM) and IaC. **Posture re-assessed every 8 hours; code/IaC scanned daily;** scans typically finish in **15–60 minutes** in the connector's geo. Scope by org/project/repo with include/exclude and auto-discovery of new repos. ([Agentless code scanning](https://learn.microsoft.com/azure/defender-for-cloud/agentless-code-scanning#how-agentless-code-scanning-works))
- **In-pipeline scanning** via the **Microsoft Security DevOps (MSDO)** GitHub Action / Azure DevOps extension (`categories: 'IaC'` for IaC), or the **Defender for Cloud CLI** for build-time gating.
- Findings produce **DevOps security recommendations** (enable secret scanning, code scanning, Dependabot, etc.) and use **code-to-cloud contextualization** to prioritize vulnerabilities actually reachable in production. Setup needs **Project Collection Admin** + **Subscription Contributor**; viewing needs **Security Admin/Reader**.

> [!tip] AZ-500 ↔ SC-100 split (DevOps Security)
> **AZ-500 (operate):** onboard GitHub, Azure DevOps and GitLab to DevOps Security. **SC-100 (architect):** the **DevSecOps** shift-left design aligned with CAF — covered more in the [[08-architecture-strategy-capstone|capstone]], referenced here for the connector mechanics.

---

## Part G — External Attack Surface Management (EASM)

**Microsoft Defender EASM** gives an **outside-in** (attacker's) view of internet-facing infrastructure. Microsoft's proprietary **recursive discovery** starts from **discovery seeds** — **domains, IP address blocks, hosts, email contacts, ASNs, WHOIS organizations** — and follows WHOIS/DNS/SSL/ASN connections outward to uncover unknown assets (domains, hosts, IP blocks, pages, SSL certs, WHOIS contacts) — shadow IT and forgotten subsidiaries you didn't know you owned. ([EASM overview](https://learn.microsoft.com/azure/external-attack-surface-management/overview))

- **Discovery groups** organize seed clusters on recurrence schedules; a **Quick Start** offers prebuilt attack surfaces by org name.
- Inventory distinguishes **confirmed inventory** vs **candidate** assets (**"Requires Investigation"**). Dashboards surface vulnerabilities, compliance and hygiene risks.
- EASM is a **separate Azure resource**, billed independently (priced on inventory size), distinct from the *internal* Defender for Cloud Inventory and from CWPP runtime protection. It integrates as an **MSEM EASM initiative**.

> [!tip] AZ-500 ↔ SC-100 split (EASM)
> **AZ-500 (operate):** run Defender EASM — create the resource, define seeds/discovery groups, review the discovered inventory + dashboards. **SC-100 (architect):** decide where EASM fits — position EASM as the outside-in discovery feed whose external findings feed the **MSEM** exposure picture.

---

## Part H — Security Exposure Management (MSEM) — SC-100 only

**Microsoft Security Exposure Management** (Defender portal, **GA November 2024**) implements Gartner's **Continuous Threat Exposure Management (CTEM)**, unifying posture across endpoints, identities, cloud (Azure/AWS/GCP via Defender for Cloud) and external surface (EASM) into one **enterprise exposure graph**. *Not available in US Government clouds (GCC, GCC High, DoD).* ([Security Exposure Management](https://learn.microsoft.com/security-exposure-management/microsoft-security-exposure-management) · [What's new — Nov 2024](https://learn.microsoft.com/security-exposure-management/whats-new#november-2024)) It underpins the SC-100 posture-process topic (attack paths, surface reduction, insights and initiatives).

Core constructs (SC-100 names these explicitly):

- **Attack paths** — simulated end-to-end chains from an **entry point** to a **critical asset**, including **hybrid** on-prem→cloud paths and **DACL-based** permission paths. Attack-path value depends on defining **critical assets** and licensing the relevant workloads. ([Attack paths overview](https://learn.microsoft.com/security-exposure-management/work-attack-paths-overview))
- **Choke points** — nodes where **many attack paths converge** — the highest-leverage remediation targets (fix-once, break-many).
- **Attack surface map + enterprise exposure graph** — visual and **KQL-queryable** graph of assets and relationships across all environments; supports **blast-radius** and entry-point/target analysis.
- **Critical asset management** — predefined + custom classification rules tag "crown-jewel" resources so prioritization focuses there.
- **Security initiatives** — workload initiatives (endpoint/identity/cloud), horizontal **threat** initiatives (e.g. ransomware protection, BEC), **threat analytics** initiatives, a **Zero Trust** initiative, and the **EASM** initiative — each tracking exposure metrics over time with recommendations and events. ([Exposure insights — security initiatives](https://learn.microsoft.com/security-exposure-management/exposure-insights-overview#security-initiatives))
- **Exposure insights** aggregate posture data to prioritize.

> [!note] MSEM vs Defender CSPM attack paths
> Both expose attack-path analysis on the same cloud security graph. **Defender for Cloud (Azure portal)** shows attack paths for cloud resources; **MSEM (Defender portal)** is the broader, cross-domain superset that also pulls in endpoints, identities and external/third-party data. For an *organization-wide* posture/exposure process, **MSEM** is the answer; for Azure-resource-only remediation, Defender for Cloud CSPM.

> [!tip] SC-100 design answer
> Define critical assets → prioritize **choke points** and critical-asset attack paths → track via **initiatives** — rather than remediating every recommendation flatly. **AZ-500 does not test MSEM** — don't spend AZ-500 study time here, but know it cold for SC-100.

---

## The AZ-500 (operate) ↔ SC-100 (architect) relationship — the unit at a glance

| Capability | AZ-500 — *operate / configure* | SC-100 — *design / evaluate* |
|---|---|---|
| **Azure Policy** | author/assign/remediate definitions & initiatives; pick the effect; build remediation tasks | shape the org-wide guardrail set (MG-scoped, `audit→deny`, DINE for landing zones) |
| **Secure Score / Inventory** | remediate recs to raise score; use Inventory for asset mgmt | evaluate posture (classic + risk-based, MCSB, criticality); drive remediation accountability |
| **CSPM tiers** | enable; use Inventory | choose Foundational vs Defender CSPM by feature need |
| **CWPP plans** | configure Servers/DB/Storage; agentless; MDVM | *select* CWPP solutions (P1 vs P2, which DB/Storage plans) |
| **Defender for Servers** | configure; agentless scanning; MDVM for VMs | recommend Plan 1 vs Plan 2; extend across hybrid/multicloud |
| **Multicloud / Arc** | connect AWS/GCP; onboard Arc machines | design integrated hybrid/multicloud posture via Arc |
| **Compliance** | assess/manage/add/customize standards | turn regulatory clauses into controls, then prove they hold |
| **Purview (compliance)** | — | design compliance solution (Compliance Manager + evidence) |
| **Priva (privacy)** | — | design privacy solution (Privacy Risk Mgmt, SRR, Consent) |
| **EASM** | implement & use (seeds, inventory) | design EASM as outside-in discovery feeding MSEM |
| **MSEM** | — | set out how exposure findings get ranked and worked |
| **DevOps Security** | connect GitHub/Azure DevOps/GitLab; configure scans | design DevSecOps shift-left process |

**The pattern to carry into the exam:** AZ-500 asks *"which switch/effect/plan, and where do I flip it"*; SC-100 asks *"given this requirement (regulation, multicloud estate, privacy law, attacker exposure), which combination is the right architecture, and how do I prove it works."*

---

## Gotchas & exam tells

> [!warning] High-frequency traps
> - **Two Secure Scores** — Defender for Cloud (Azure/multicloud) here vs **M365 Microsoft Secure Score** (productivity) in the [[07-apps-m365-data-protection|apps & M365 unit]]. The most common distractor. Classic recalcs **every 8 hours**; only **built-in MCSB** recs count; **Preview** recs and risk prioritization **don't** affect the classic score.
> - **Control = all-or-nothing** — a classic control awards points only when *all* its recs are healthy for *all* resources. MFA (weight 10) is the top control.
> - **`Modify` / `DeployIfNotExists` need a managed identity** with the right RBAC role at scope, and **don't auto-fix existing resources** — you must run a **remediation task** (new/updated resources auto-remediate). Assigning DINE needs **User Access Administrator**. `audit` ≠ `deny` (audit never blocks).
> - **Policy assigned at a management group still evaluates only at subscription/RG level.**
> - **Agentless scanning is point-in-time, not real-time** — requires **Defender for Servers Plan 2** *or* **Defender CSPM**, and is **on by default** with either.
> - **JIT, FIM, malware/secrets scanning, premium MDVM, OS baseline/update assessment, regulatory compliance = Defender for Servers Plan 2** (Plan 1 is EDR + agent-based VA only). Agent-based VA is **P1 and P2**.
> - **Defender for Servers no longer uses the Log Analytics / Azure Monitor agent** for most features — MDE integration + agentless scanning replace them.
> - **Adding standards beyond MCSB needs a paid plan** — any plan **except** Defender for Servers P1 / Defender for API P1. **Custom standards/recommendations (KQL) need Defender CSPM.** A standard with no in-scope resources won't display.
> - **Grayed-out compliance controls** = no automated assessment (manual/process/platform-responsibility); attest via the `manual` effect.
> - **MCSB is the *default* standard, is itself a Policy initiative**, and is the basis of the classic score. **MCSB v2 (preview)** adds an **AI Security** domain (7 recs, 420+ policy defs).
> - **AWS/GCP compliance freshness = 4 hours**; defaults are **AWS Foundational Security Best Practices** / **GCP Default**. Connectors **auto-deploy the Arc agent**.
> - **EASM is outside-in discovery** (a separate, separately-billed Azure resource), **not** the internal Inventory and **not** runtime CWPP.
> - **MSEM is SC-100-only** (GA Nov 2024, Defender portal, **not in US Gov clouds**) — attack paths → **choke points** → initiatives. AZ-500 does not test it.
> - **Purview Compliance Manager vs Defender for Cloud Regulatory Compliance** — Compliance Manager governs the org/M365 compliance *program* (incl. non-technical controls) and **ingests Defender for Cloud data automatically**; Defender for Cloud validates *Azure/multicloud resource* posture. SC-100 answers often need **both**.
> - **Priva ≠ Purview** — Priva is privacy operations (Privacy Risk Mgmt, **Subject Rights Requests** for DSR/DSAR, Consent, Tracker Scanning); Purview is governance/compliance.

---

## Authoritative references

Consolidated, deduplicated list also lives in [[99-Appendix#C. Consolidated authoritative references|Appendix · section C]].

- [Azure Policy overview](https://learn.microsoft.com/azure/governance/policy/overview)
- [Azure Policy effects & order of evaluation](https://learn.microsoft.com/azure/governance/policy/concepts/effect-basics)
- [Remediate non-compliant resources (remediation structure)](https://learn.microsoft.com/azure/governance/policy/concepts/remediation-structure)
- [Secure score & security controls in Defender for Cloud](https://learn.microsoft.com/azure/defender-for-cloud/secure-score-security-controls)
- [Defender for Servers overview](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-servers-overview)
- [Select a Defender for Servers plan](https://learn.microsoft.com/azure/defender-for-cloud/plan-defender-for-servers-select-plan)
- [Agentless machine scanning](https://learn.microsoft.com/azure/defender-for-cloud/concept-agentless-data-collection)
- [Auto-deploy vulnerability assessment](https://learn.microsoft.com/azure/defender-for-cloud/auto-deploy-vulnerability-assessment)
- [Agentless malware scanning](https://learn.microsoft.com/azure/defender-for-cloud/agentless-malware-scanning)
- [Deploy MDVM](https://learn.microsoft.com/azure/defender-for-cloud/deploy-vulnerability-assessment-defender-vulnerability-management)
- [Microsoft cloud security benchmark introduction](https://learn.microsoft.com/security/benchmark/azure/introduction)
- [Security policy & recommendations concept](https://learn.microsoft.com/azure/defender-for-cloud/security-policy-concept)
- [Assign regulatory compliance standards](https://learn.microsoft.com/azure/defender-for-cloud/assign-regulatory-compliance-standards)
- [Regulatory compliance dashboard](https://learn.microsoft.com/azure/defender-for-cloud/regulatory-compliance-dashboard)
- [Regulatory compliance FAQ](https://learn.microsoft.com/azure/defender-for-cloud/faq-regulatory-compliance)
- [Determine compliance requirements (multicloud)](https://learn.microsoft.com/azure/defender-for-cloud/plan-multicloud-security-determine-compliance-requirements)
- [Connect AWS accounts to Defender for Cloud](https://learn.microsoft.com/azure/defender-for-cloud/quickstart-onboard-aws)
- [Connect GCP projects to Defender for Cloud](https://learn.microsoft.com/azure/defender-for-cloud/quickstart-onboard-gcp)
- [Onboard machines to Defender for Cloud (Arc)](https://learn.microsoft.com/azure/defender-for-cloud/quickstart-onboard-machines)
- [Azure Arc overview](https://learn.microsoft.com/azure/azure-arc/overview)
- [Defender for SQL Servers on machines](https://learn.microsoft.com/azure/defender-for-cloud/defender-for-sql-on-machines-overview)
- [DevOps posture management overview](https://learn.microsoft.com/azure/defender-for-cloud/concept-devops-environment-posture-management-overview)
- [Agentless code scanning](https://learn.microsoft.com/azure/defender-for-cloud/agentless-code-scanning)
- [Defender EASM overview](https://learn.microsoft.com/azure/external-attack-surface-management/overview)
- [What is Microsoft Security Exposure Management?](https://learn.microsoft.com/security-exposure-management/microsoft-security-exposure-management)
- [MSEM attack paths overview](https://learn.microsoft.com/security-exposure-management/work-attack-paths-overview)
- [MSEM exposure insights & initiatives](https://learn.microsoft.com/security-exposure-management/exposure-insights-overview)
- [Microsoft Purview service description — Compliance Manager](https://learn.microsoft.com/office365/servicedescriptions/microsoft-365-service-descriptions/microsoft-365-tenantlevel-services-licensing-guidance/microsoft-purview-service-description)
- [Priva data privacy solutions (learning path)](https://learn.microsoft.com/training/paths/priva-data-privacy-solutions/)
- [How Priva works with Microsoft Purview](https://learn.microsoft.com/privacy/priva/priva-setup)
- [AZ-500 study guide](https://learn.microsoft.com/credentials/certifications/resources/study-guides/az-500)
- [SC-100 study guide](https://learn.microsoft.com/credentials/certifications/resources/study-guides/sc-100)

---

> **Navigation:** ← Prev [[04-secure-compute-containers]] · Next → [[06-secops-siem-xdr-soar]] · Index [[00-Strategy-and-Map]] · Appendix [[99-Appendix]]
