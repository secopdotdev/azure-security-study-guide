---
title: "Secure Networking & Edge Protection — Full Guide"
aliases:
  - "20-Secure-Networking"
  - "Secure Networking & Edge Protection — Full Guide"
  - "Secure Networking"
tags:
  - az500
  - sc100
  - networking
  - nsg
  - asg
  - azure-firewall
  - private-link
  - private-endpoint
  - vpn
  - expressroute
  - virtual-wan
  - waf
  - ddos
  - app-gateway
  - front-door
  - network-watcher
  - sse
  - global-secure-access
  - zero-trust
  - full-guide
tier: full
prereqs: [identity-access-foundations]
---

# Secure Networking & Edge Protection — Full Guide

> **Unit 2 of 8.** The comprehensive full-coverage note for *Secure Networking & Edge Protection (NSG/ASG, Firewall, Private Link, VPN, WAF, SSE)*. This is AZ-500's largest single engineering domain (Secure networking, ~20-25%).
> **Companion notes:** quick recall in [[01-Cheat-Sheet|the cheat-sheet]] (see fold note below) · the highest-yield concepts in [[02-High-ROI-Explanations#Unit 2 — Secure Networking & Edge Protection|the High-ROI entry]] · date-sensitive facts, glossary, and the deprecation timeline in [[99-Appendix]].
> **Prerequisite:** [[01-identity-access-foundations|Identity, Access & Privileged Access]] — every network control authorizes *against identity*. See the sequencing rationale in [[00-Strategy-and-Map]].

> [!info] Cheat-sheet fold
> The 5-section [[01-Cheat-Sheet]] interleaves networking facts into other units (Private Endpoints appear under *Data*; private clusters/UDR under *Compute*; WAF/Front Door/Private Link under the *Apps/Capstone* section) and does **not** carry a dedicated "Secure Networking" heading. The cheat-sheet link above points to the whole note rather than a section anchor — use this full guide as the primary networking reference.

> [!abstract] The organizing axis
> **AZ-500 operates the control; SC-100 designs and evaluates it.** Every control below is taught operationally first (the knob you turn — NSG/ASG, Firewall, Private Endpoint, WAF, DDoS, gateways), then the design/evaluation layer is attached as a small delta for the *same* primitive. SC-100 adds only one genuinely new layer — **Security Service Edge** (Entra Internet/Private Access), which is the *same Zero Trust segmentation goal delivered through identity* instead of a VNet appliance. The explicit operate↔architect mapping is in [[#12. AZ-500 (operate) ↔ SC-100 (architect): the throughline|§12]].

Network segmentation and private connectivity are the next Zero Trust layer after identity. They govern how every downstream workload — [[04-secure-compute-containers|compute]], [[03-data-storage-keyvault|storage/databases & Key Vault]], and apps — is exposed or isolated. This unit owns the network/edge layer end to end. The unifying principle is **default-deny, then authorize each flow explicitly**: micro-segment, assume breach, and ensure a compromised tier cannot pivot laterally.

---

## 1. Network Security Groups (NSGs) and Application Security Groups (ASGs)

### NSG — the stateful L3-L4 filter

An **NSG** is a **stateful** Layer 3-4 packet filter: a prioritized list of allow/deny rules, each matching the 5-tuple `{source, source port, destination, destination port, protocol}`. You attach it to a **subnet**, a **NIC**, or both.

- **Custom rule priorities run 100-4096** — the **lowest number is evaluated first**, and the **first match wins** (no rule below a match is considered).
- **Default rules occupy 65000-65500** and cannot be deleted: they **allow inbound from `VirtualNetwork` and `AzureLoadBalancer`**, **allow outbound to `VirtualNetwork` and `Internet`**, and **`DenyAllInbound`** from the Internet (with the matching `DenyAllOutBound` at 65500).
- Because NSGs are **stateful**, an allowed inbound flow's **return traffic is permitted automatically** — you do **not** write a mirror outbound rule. (This is a frequent exam distractor.)

**Effective rules when both levels apply.** When a subnet NSG and a NIC NSG both bind to a flow, the result is the **intersection** — for **inbound**, the subnet NSG is evaluated, then the NIC NSG, and **both must allow**; for **outbound**, the NIC NSG then the subnet NSG. Use Network Watcher **"effective security rules"** (§10) to compute the real, merged rule set on a NIC.

### ASG — policy by role, not by IP

An **Application Security Group** lets you reference a **group of NICs** as the source or destination of an NSG rule, decoupling policy from addressing. Membership is by NIC.

- **All NICs in an ASG must reside in the same VNet** as the first NIC assigned; when an ASG is used as **both** source and destination of a rule, all referenced NICs must share that VNet. **Cross-VNet ASG membership is invalid.**
- This is the idiomatic way to do **role-based micro-segmentation** (`asg-web` / `asg-app` / `asg-db`) that **survives autoscale** — a new VM's NIC joins the ASG and inherits the policy instantly, with no IP edits.

### Service tags — Microsoft-managed IP ranges

**Service tags** are symbolic, Microsoft-maintained IP-range groupings — `VirtualNetwork`, `Internet`, `AzureLoadBalancer`, `Storage`, `AzureKeyVault`, `Sql`, `AzureCloud`, and regional variants like `Storage.EastUS`. Use them in NSG **and** Azure Firewall rules so you never hardcode Microsoft ranges (which change constantly).

> [!example] Worked example — 3-tier app, web→app→db and nothing else
> Put web VMs in `asg-web`, app VMs in `asg-app`, db VMs in `asg-db` (one VNet). NSG rules: allow `asg-web → asg-app:443`, allow `asg-app → asg-db:1433`, then a low-priority **deny-all**. The db tier never learns the app tier's IPs; autoscale adds NICs and they inherit policy. Use the `AzureLoadBalancer` service tag to permit health probes, and `Storage`/`AzureKeyVault` tags instead of curating Microsoft IPs.

> [!note] AZ-500 ↔ SC-100
> **AZ-500 (operate):** create NSGs/ASGs, order rules by priority, apply service tags, choose subnet-vs-NIC placement, validate with effective rules. **SC-100 (architect):** evaluate whether the segmentation enforces least-privilege east-west isolation per **MCSB**; recommend ASG-based tiering over flat allow-all subnets.

---

## 2. User-defined routes (UDRs)

Azure injects **system routes** automatically (intra-VNet, to peered VNets, to gateways, and a default route to the Internet). A **route table** carrying **user-defined routes** overrides them on a per-subnet basis.

**Next-hop types:**

| Next hop | Use |
|---|---|
| `VirtualAppliance` | Force traffic to a firewall/NVA **private IP** — the workhorse for forced tunneling |
| `VirtualNetworkGateway` | Send to a VPN/ExpressRoute gateway (and propagate BGP) |
| `VnetLocal` | Keep within the VNet |
| `Internet` | Out to the Internet |
| `None` | **Black-hole** (drop) the traffic |

**Route-selection precedence:** **UDR > BGP-learned > system route**, with **longest-prefix match** as the tiebreaker among same-source candidate routes.

The canonical pattern is `0.0.0.0/0 → VirtualAppliance (Azure Firewall private IP)` to **force all egress through the firewall** for inspection.

> [!warning] Forced-tunnel gotcha
> A UDR pointing all traffic at the firewall, **but the firewall's own rules don't permit the flow**, results in a **silent drop** — the classic "why is nothing reaching the Internet?" misconfiguration. Validate with Network Watcher **next hop** (does the packet actually go to the firewall?) and **IP flow verify** (is it allowed there?).

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** author route tables, force-tunnel through a firewall, black-hole risky ranges. **SC-100:** evaluate that the routing *actually* guarantees inspection — no asymmetric paths, no missing return route — aligning to hub-spoke reference architectures.

---

## 3. Azure Virtual Network Manager (AVNM)

**AVNM** centrally manages connectivity and security across many VNets and subscriptions from a single management-group/subscription scope. Three concepts:

1. **Network groups** — collections of VNets with **static** (manual) membership or **dynamic** membership driven by **Azure Policy** conditions (e.g., all VNets tagged `env=prod`). New VNets that match are **auto-enrolled** into the group's configurations.
2. **Connectivity configurations** — **hub-and-spoke** or **mesh** topology applied at scale (AVNM auto-creates the underlying peerings), including direct spoke-to-spoke connectivity (connected groups).
3. **Security admin rules** — global allow/deny rules enforced **before NSGs**, which **NSG owners cannot override**. This lets a central security team mandate "deny SSH/RDP from Internet everywhere" while still delegating the rest of the NSG to app teams.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** create network groups, deploy connectivity configs, author security admin rules. **SC-100:** evaluate AVNM as the governance lever for **landing-zone-scale segmentation** (ties to [[05-posture-governance-defender-cloud|Posture & Governance]]); recommend **dynamic** groups so new workloads inherit guardrails automatically.

---

## 4. Peering, VPN Gateway, ExpressRoute encryption, and Virtual WAN

### VNet peering (non-transitive)

**VNet peering** privately connects two VNets (same-region or global) over the Microsoft backbone. It is **non-transitive** — spokes peered to a hub **cannot reach each other through the hub by default**. Spoke-to-spoke requires one of: a **hub NVA/Azure Firewall + UDRs**, **gateway transit**, or an **AVNM mesh/connectivity configuration**.

### VPN Gateway

- **Site-to-Site (S2S):** an **IPsec/IKE** tunnel to an on-prem VPN device; active-active and zone-redundant SKUs provide HA.
- **Point-to-Site (P2S):** individual client tunnels. **Protocols: OpenVPN, IKEv2, SSTP.** **Authentication: certificate, Microsoft Entra ID, or RADIUS/Active Directory.** Entra ID auth lets you apply **Conditional Access** to the VPN (link back to [[01-identity-access-foundations|identity]]). *(Note: not every auth method pairs with every protocol — e.g., Entra ID authentication is used with OpenVPN.)*

### ExpressRoute encryption (a classic gotcha)

**ExpressRoute is a *private* circuit but is *NOT encrypted by default*.** When a compliance regime mandates encryption-in-transit, add it explicitly:

- **MACsec** — **Layer-2** encryption on **ExpressRoute Direct** ports.
- **IPsec over ExpressRoute private peering** — **Layer-3** (e.g., a VPN gateway tunnel riding the ER circuit).

### Virtual WAN and the secured virtual hub

**Virtual WAN (vWAN)** is a Microsoft-managed networking hub providing automated any-to-any (branch, VNet, user) connectivity — replacing hand-built hub-spoke. A **secured virtual hub** is a vWAN hub with **Azure Firewall** (or a supported third-party SECaaS provider) integrated and managed through **Azure Firewall Manager**; **routing intent** directs Internet and private (spoke-to-spoke) traffic through the firewall **without manual UDRs on every spoke** — the scalable replacement for hand-built hub-spoke + UDR.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** stand up peering/gateways, configure P2S auth, enable ER encryption, build a secured hub. **SC-100:** evaluate the hybrid/multi-cloud connectivity fabric — when a vWAN secured hub beats classic hub-spoke, where encryption-in-transit is mandated, and VPN-vs-ExpressRoute trade-offs.

---

## 5. Private connectivity to PaaS — Service Endpoints, Private Endpoints, Private Link service

This pair is the **single most confused topic** in the unit and almost always carries an item on both exams.

### Service Endpoint

Extends the **VNet's identity** to a PaaS service so the service firewall can allow "this subnet." The PaaS resource **keeps its public IP**; traffic stays on the Azure backbone, but the endpoint is **still public-facing** and **not reachable from on-premises**. Lightweight, free, scoped to **service + region**.

### Private Endpoint (Azure Private Link)

Injects a **private-IP NIC** into your subnet that maps to **one specific PaaS resource instance** (often a specific **sub-resource**, e.g., `blob`, `sqlServer`, `vault`). You can then **disable public network access** on the resource entirely. **Reachable from on-premises** over VPN/ExpressRoute. It also provides **data-exfiltration protection** (the endpoint maps to one named resource, not the whole service).

> [!danger] The #1 Private Endpoint failure — missing Private DNS zone
> A Private Endpoint **requires DNS integration**: a **Private DNS zone matching `privatelink.<service>`** (e.g., `privatelink.blob.core.windows.net`) linked to the consuming VNet(s), so the public FQDN **CNAME-resolves to the private IP**. **Omit the zone and name resolution returns the public IP** — the "private" connection is silently bypassed. This is the textbook "works in the portal, breaks in code" bug.

### Private Link service

The **provider** side: expose **your own** service (fronted by a **Standard Load Balancer**) to consumers in **other VNets, subscriptions, or Microsoft Entra tenants** via *their* private endpoints — **no VNet peering, no public exposure**. This is how SaaS/ISVs offer private connectivity to customers.

| Dimension | **Service Endpoint** | **Private Endpoint** | **Private Link service** |
|---|---|---|---|
| Direction | Consumer → PaaS | Consumer → PaaS | Consumer → **your** service |
| IP model | PaaS keeps **public IP** | **Private IP** for one resource | Behind a **Standard LB** |
| Reachable from on-prem | ❌ No | ✅ Yes | ✅ Yes (via PE) |
| Disable public access | ❌ No | ✅ Yes | n/a |
| DNS requirement | None | **`privatelink.*` zone** | Consumer-side PE DNS |
| Granularity | Service + region | One resource instance | Your published service |

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** implement endpoints, wire Private DNS, disable public access. **SC-100:** choose a private-connectivity strategy to **minimize the public attack surface** (fewer public IPs also reduces DDoS exposure); design ISV private publishing with Private Link service. Private Endpoints for Key Vault/Storage tie to [[03-data-storage-keyvault|Data, Storage & Key Management]].

---

## 6. Network integration for App Service / Functions, ASE, SQL MI, and TLS

### App Service & Functions — three distinct features (don't conflate)

- **Regional VNet integration** — gives the app **outbound** access into a **delegated subnet** (to reach private endpoints, on-prem). It does **not** secure inbound.
- **Private Endpoint** — gives the app **private inbound** access and lets you **disable its public endpoint**.
- **Access restrictions** — IP / service-tag / Service-Endpoint allow-lists on the **public** inbound endpoint.

### App Service Environment (ASE v3)

A **single-tenant** App Service deployment **injected into a customer subnet** (delegated to `Microsoft.Web/hostingEnvironments`), available as **internal (ILB)** or **external** (with an internal or external VIP). Because it lives in your subnet, **NSGs and UDRs apply directly** — full network control, unlike multi-tenant App Service.

### Azure SQL Managed Instance

Deployed into a **dedicated, delegated subnet** (`Microsoft.Sql/managedInstances`) that **requires an associated NSG and a route table**. Connection types:

- **Redirect** — the client connects **directly to the node**: lower latency / higher throughput, but requires extra NSG ports open. *(Redirect is the **default** connection type as of October 2025.)*
- **Proxy** — all traffic flows via the MI gateway: simpler firewalling, higher latency.

### TLS to applications

- **App Service:** bind custom domains with **App Service managed certs** or **Key Vault certs**; enforce **minimum TLS version (1.2+)** and HTTPS-only.
- **API Management (APIM):** control TLS/cipher policy, enforce **mutual TLS (client-certificate)** validation; can be VNet-injected (internal/external) to combine with the controls above. *(APIM security configuration itself is covered in [[07-apps-m365-data-protection|the Apps & M365 unit]]; TLS-to-applications is the explicit AZ-500 networking objective.)*

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** implement VNet integration vs Private Endpoint, ASE/SQL-MI subnet config, TLS/mTLS enforcement. **SC-100:** design app-tier exposure (**private inbound + restricted public**) and a TLS strategy spanning App Service + APIM as part of the web-workload security baseline.

---

## 7. Azure Firewall, Firewall Manager, and firewall policies

**Azure Firewall** is a cloud-native, stateful, highly available, auto-scaling firewall-as-a-service.

### SKUs

| SKU | Highlights | Approx. throughput |
|---|---|---|
| **Basic** | SMB-scale; **Threat Intelligence alert-only**; NAT/Network/Application rules | up to ~250 Mbps |
| **Standard** | TI **alert-and-deny**; **web categories**, FQDN filtering; DNS proxy/custom DNS | up to ~30 Gbps |
| **Premium** | All Standard **+ TLS inspection, IDPS, URL filtering**; **PCI DSS** | up to **~100 Gbps** |

### Premium deep dive

- **TLS inspection** decrypts → inspects → re-encrypts **outbound/east-west** TLS using a **customer-provided CA certificate stored in Azure Key Vault** — that is what lets **IDPS** and **URL filtering** see *inside* HTTPS. (Key Vault: [[03-data-storage-keyvault|Data, Storage & Key Management]].)
- **IDPS** is **signature-based** (continuously updated), with per-signature modes **Disabled / Alert / Alert and Deny**, applied across L3-L7. Configurable **private IP ranges** classify traffic as **inbound, outbound, or internal/east-west**.
- **URL filtering** matches the full path (vs Standard's web-category FQDN matching).

### Firewall Policy

Rules live in a **Firewall Policy** (tiers **Basic / Standard / Premium**, matching the firewall SKU) rather than legacy Classic rules:

- **Hierarchical** parent/child inheritance — a child policy inherits a parent's rule collection groups; **parent rules win and are evaluated first**, and Threat Intel mode can only be made **stricter** in a child.
- **Rule processing order is always DNAT → Network → Application**, regardless of priority or inheritance.
- **IP Groups** consolidate addresses for reuse.
- **Azure Firewall Manager** centrally manages policies across hub VNets and **secured virtual hubs** (§4), and can associate a DDoS plan + WAF policy in the same pane.

**Governance hook:** Azure Policy definitions exist to require Threat Intelligence, multi-AZ deployment, IDPS, TLS inspection, DNS proxy, and Premium upgrade — feeding [[05-posture-governance-defender-cloud|Posture & Governance]].

> [!warning] Downgrade edge case
> **Downgrading Premium → Standard fails** until you remove **TLS inspection, IDPS *Alert and Deny*, URL filtering, and web-category rules** — a Standard-tier policy cannot carry Premium features.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** deploy the firewall, author policies, set IDPS/TLS, manage via Firewall Manager. **SC-100:** **select the SKU against a regulatory/Zero-Trust requirement** (e.g., Premium for inspect-encrypted-egress + PCI), and design a centralized policy hierarchy across landing zones.

---

## 8. Application Gateway, Front Door / CDN, and Web Application Firewall (WAF)

### Application Gateway — regional L7

A **regional, Layer-7** reverse proxy / load balancer (URL routing, SSL offload / end-to-end TLS, **mutual TLS**, autoscaling, redirection). **WAF is delivered by the WAF_v2 tier** (OWASP CRS managed rules, custom rules, end-to-end + mutual TLS). Use it for a single-region app, internal L7, or mTLS-to-backends.

### Azure Front Door — global L7 + CDN

A **global, Layer-7** application-delivery network: anycast edge, path-based + latency routing, **CDN caching**, SSL offload, and an edge **WAF**. The **Premium** tier adds **Private Link to origins** (so backends need no public IP), **managed rule sets**, and **bot protection**. Use it for multi-region, global users, and edge caching.

### Web Application Firewall (WAF)

Protects against the **OWASP Top 10** (SQLi, XSS, etc.).

- **Modes:** **Detection** (log only) → **Prevention** (block).
- **Managed rules:** **OWASP CRS** on Application Gateway; **Default Rule Set (DRS)** + Bot Manager rules on Front Door.
- **Custom rules:** match conditions, **rate limiting**, **geo-filtering**, IP allow/deny.

**Choosing — the discriminator is scope:** global / multi-region / edge-cache + WAF → **Front Door** (Premium for Private Link origins). Single-region or internal L7 with mTLS → **App Gateway WAF_v2**. They also **compose** — Front Door at the edge → App Gateway regionally.

> [!example] Worked example
> Global e-commerce site, worldwide users, WAF + caching + DDoS at the edge → **Front Door Premium**, origins reached over **Private Link** so backends have no public IP. A single-region internal API needing mTLS to backends → **App Gateway WAF_v2**.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** deploy App Gateway / Front Door, attach WAF policies, tune rules and modes. **SC-100:** decide which tier the WAF belongs in and pair it with DDoS so web traffic is filtered in layers. (App-security design depth: [[07-apps-m365-data-protection|Apps & M365]].)

---

## 9. Azure DDoS Protection — when to recommend

Free **infrastructure DDoS protection** already covers **every Azure public IPv4/IPv6** (volumetric/protocol, no configuration). The **paid** service adds adaptive tuning, telemetry, alerting, mitigation reports/flow logs, a Sentinel connector, and an SLA — in two tiers:

| | **DDoS IP Protection** | **DDoS Network Protection** |
|---|---|---|
| Billing | **Per protected public IP** | **Per plan** (covers up to **100 IPs**, **tenant-wide across subscriptions**) |
| Core L3/L4 mitigation, metrics, reports, Sentinel | ✅ | ✅ |
| **DDoS Rapid Response (DRR)** | ❌ | ✅ |
| **Cost protection** (credits for scale-out during an attack) | ❌ | ✅ |
| **WAF discount** | ❌ | ✅ (App Gateway WAF billed at the **non-WAF rate** in a protected VNet, v1 & v2) |

**Microsoft's "recommend-when" rule (memorize the number):**

- **< 15** public IP resources → **IP Protection** is cheaper.
- **> 15** public IP resources → **Network Protection** is cheaper *and* unlocks **Rapid Response, cost protection, and the WAF discount**.

> [!warning] Limitation
> Multitenant PaaS (e.g., **Virtual WAN**, some APIM modes) and a public IP on a **NAT Gateway** are **not** supported targets for the paid tiers.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** decide whether DDoS Protection is warranted — pick the tier by **IP count + feature need**. **SC-100:** fold DDoS into the resiliency/BCDR and edge-protection design; pair with WAF and Private Endpoints to **shrink the public attack surface**.

---

## 10. Monitoring with Network Watcher

A regional, data-plane diagnostics service:

- **Connection Monitor** — continuous reachability/latency between endpoints (Azure, on-prem, external).
- **IP flow verify** — "is this 5-tuple **allowed or denied, and by which NSG rule**?"
- **NSG diagnostics / effective security rules** — the computed, merged rule set on a NIC/subnet.
- **Next hop** — shows where a packet to a destination is routed (validates UDRs).
- **Packet capture**, **Connection troubleshoot**, **VPN troubleshoot**.
- **Flow logs** → **Traffic Analytics** (top talkers, malicious-flow detection), feeding [[06-secops-siem-xdr-soar|Security Operations]].

> [!note] Currency — flow logs
> **NSG flow logs are being retired** (no new NSG flow logs after 2025-06-30; full retirement **2027-09-30**). **Virtual network (VNet) flow logs** are the recommended replacement. **Both still feed Traffic Analytics**, so the capability described above is unchanged — only the resource you attach the log to differs.

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** troubleshoot with Network Watcher — run IP flow verify, effective rules, flow logs. **SC-100:** design network telemetry that **feeds XDR/SIEM** and **validates the segmentation actually holds**.

---

## 11. Security Service Edge — Microsoft Entra Internet Access & Private Access (the SC-100 delta)

This is the **SC-100-only** layer — *not in scope for AZ-500*. It is the **same Zero Trust segmentation goal delivered through identity** instead of (or alongside) VNet appliances.

**Global Secure Access (GSA)** is the **unifying term** and the unified location in the **Microsoft Entra admin center** for Microsoft's **Security Service Edge (SSE)**, built on Zero Trust (least privilege, verify explicitly, assume breach) and delivered from Microsoft's global WAN. GSA comprises two products:

### Microsoft Entra Internet Access — identity-aware SWG

A cloud-delivered, **identity-aware secure web gateway (SWG)**, configured at the **tenant level**. It enforces **Conditional Access**, web content filtering, and TLS-based inspection on **Internet** and **Microsoft 365** traffic. It supports **cross-tenant configurations for Microsoft Services** — e.g., **tenant restrictions** that block users from signing into unsanctioned M365 tenants from managed devices.

### Microsoft Entra Private Access — ZTNA, no VPN

**Zero Trust Network Access (ZTNA)** that replaces legacy VPN. Built on **Microsoft Entra application proxy**, it provides **per-app**, Conditional-Access-gated access to private resources on **any port/protocol (TCP/UDP)**, across hybrid/multi-cloud, with **no inbound firewall rules** (the **Private Network Connector** dials **outbound**). **Quick Access** publishes ranges of IPs/FQDNs (a transition state); **per-app access** scopes individual apps. It is more granular than a VPN because access is **identity + device + risk** evaluated continuously.

### Shared mechanics

The **Global Secure Access client** on endpoints acquires traffic per **traffic forwarding profiles** — **Internet access**, **Microsoft 365 access**, and **Private access** — administered with the **Global Secure Access Administrator** role. GSA **coexists side-by-side** with third-party SSE (Cisco Secure Access, Palo Alto Prisma, Netskope), handling a subset of traffic.

> [!example] Worked SC-100 evaluation — "remote workforce, no VPN, least-privilege app access, block personal M365"
> Deploy **Entra Private Access** for per-app private connectivity (CA per app, connector outbound-only, no inbound firewall rule) + **Entra Internet Access** as the SWG with **tenant restrictions** for the cross-tenant M365 control. This is **identity-delivered micro-segmentation** — the network-fabric controls (NSG/Firewall/PE) still protect the *resources*, but user *access* is governed at the SSE edge. Integrates with Conditional Access from [[01-identity-access-foundations|identity]].

> [!note] AZ-500 ↔ SC-100
> **AZ-500:** *(not in scope — SSE is SC-100 only).* **SC-100:** weigh Entra Internet Access (web gateway and Microsoft services traffic, cross-tenant included) and Entra Private Access — choose **SSE vs traditional VPN/firewall**.

---

## 12. AZ-500 (operate) ↔ SC-100 (architect): the throughline

The whole unit is **one idea applied at every layer** — *default-deny, then authorize each flow explicitly* (Zero Trust "assume breach" at the network). **AZ-500 makes you *build* the controls; SC-100 makes you *choose between* them for a stated requirement.**

| Layer | **AZ-500 verb — operate** | **SC-100 verb — architect** |
|---|---|---|
| NSG / ASG / UDR / AVNM | Configure rules, routes, security admin rules | Evaluate segmentation vs **MCSB / Zero Trust** |
| Peering / VPN / ExpressRoute / vWAN | Build connectivity, encrypt ER, build secured hub | Choose hybrid fabric, when secured hub beats hub-spoke |
| Private Link / endpoints | Implement PE + Private DNS, disable public access | Minimize public attack surface; design ISV publishing |
| App/data integration (App Service, ASE, SQL MI, TLS) | VNet-integrate, subnet config, enforce TLS/mTLS | Design app-tier exposure + TLS baseline |
| Firewall (SKU / policy) | Deploy, set IDPS/TLS, manage via Firewall Manager | **Select SKU vs compliance**, central policy hierarchy |
| App Gateway / Front Door / WAF | Attach + tune WAF, choose modes | **Place WAF at the correct tier**, layer with DDoS |
| DDoS | **Recommend IP vs Network tier** (the number: 15 IPs) | Fold into resiliency / edge design |
| Network Watcher | Run diagnostics / flow logs | Design telemetry into **XDR/SIEM** |
| **SSE (Entra Internet/Private Access)** | — *(not in scope)* | **Evaluate SWG/ZTNA vs VPN, cross-tenant M365** |

Everything here **authorizes against [[01-identity-access-foundations|identity]]** and **gates exposure** for compute, storage/databases, and apps — making this unit the **connective tissue** of the Zero Trust architecture.

---

## Cross-references

- **Prerequisite:** [[01-identity-access-foundations|Identity, Access & Privileged Access]] — every network control authorizes against RBAC / Conditional Access; P2S Entra-ID auth, SSE Conditional Access, and Firewall managed identity all consume it.
- **Adjacent / downstream units:**
  - [[03-data-storage-keyvault|Data, Storage & Key Management]] — Private Endpoints / Private Link for Key Vault & Storage; the Key Vault CA cert behind Firewall Premium TLS inspection.
  - [[04-secure-compute-containers|Secure Compute, Containers & Endpoints]] — private AKS clusters, egress via Firewall/UDR, NSGs around VM/Bastion/JIT workloads sitting inside this perimeter.
  - [[05-posture-governance-defender-cloud|Posture, Governance & Compliance]] — Azure Policy enforcement of firewall/IDPS/TLS/multi-AZ; AVNM as the landing-zone segmentation lever.
  - [[06-secops-siem-xdr-soar|Security Operations (Sentinel, XDR, SOAR)]] — Network Watcher flow logs → Traffic Analytics → Sentinel detection.
  - [[07-apps-m365-data-protection|Apps, API & M365 Data Protection]] — APIM security config, WAF/Front Door/App Gateway app-security design, DDoS in BCDR/resiliency.
- **Recall & index:** [[01-Cheat-Sheet]] (networking folded into other unit sections — see top-of-note callout) · [[02-High-ROI-Explanations#Unit 2 — Secure Networking & Edge Protection|High-ROI · Unit 2]] · [[99-Appendix]]

---

## Authoritative references

- [Network security groups overview](https://learn.microsoft.com/azure/virtual-network/network-security-groups-overview)
- [Application security groups](https://learn.microsoft.com/azure/virtual-network/application-security-groups)
- [Service tags overview](https://learn.microsoft.com/azure/virtual-network/service-tags-overview)
- [User-defined routes overview](https://learn.microsoft.com/azure/virtual-network/virtual-networks-udr-overview)
- [Azure Virtual Network Manager — security admin rules](https://learn.microsoft.com/azure/virtual-network-manager/concept-security-admins)
- [VNet peering overview](https://learn.microsoft.com/azure/virtual-network/virtual-network-peering-overview)
- [Point-to-Site VPN — about](https://learn.microsoft.com/azure/vpn-gateway/point-to-site-about)
- [ExpressRoute encryption (MACsec / IPsec)](https://learn.microsoft.com/azure/expressroute/expressroute-about-encryption)
- [Secured virtual hub](https://learn.microsoft.com/azure/firewall-manager/secured-virtual-hub)
- [Private Endpoint overview](https://learn.microsoft.com/azure/private-link/private-endpoint-overview)
- [Private Endpoint DNS configuration](https://learn.microsoft.com/azure/private-link/private-endpoint-dns)
- [Private Link service overview](https://learn.microsoft.com/azure/private-link/private-link-service-overview)
- [Compare Private Endpoints and Service Endpoints](https://learn.microsoft.com/azure/virtual-network/vnet-integration-for-azure-services#compare-private-endpoints-and-service-endpoints)
- [App Service VNet integration](https://learn.microsoft.com/azure/app-service/overview-vnet-integration)
- [App Service Environment overview](https://learn.microsoft.com/azure/app-service/environment/overview)
- [SQL Managed Instance connectivity architecture](https://learn.microsoft.com/azure/azure-sql/managed-instance/connectivity-architecture-overview)
- [Choose the right Azure Firewall SKU](https://learn.microsoft.com/azure/firewall/choose-firewall-sku)
- [Azure Firewall Premium features (TLS / IDPS / URL filtering)](https://learn.microsoft.com/azure/firewall/premium-features)
- [Azure Firewall Policy overview](https://learn.microsoft.com/azure/firewall-manager/policy-overview)
- [Azure Firewall rule processing logic](https://learn.microsoft.com/azure/firewall/rule-processing)
- [Application Gateway WAF overview](https://learn.microsoft.com/azure/web-application-firewall/ag/ag-overview)
- [Azure Front Door overview](https://learn.microsoft.com/azure/frontdoor/front-door-overview)
- [Web Application Firewall overview](https://learn.microsoft.com/azure/web-application-firewall/overview)
- [DDoS Protection SKU comparison](https://learn.microsoft.com/azure/ddos-protection/ddos-protection-sku-comparison)
- [DDoS Protection FAQ (tier choice / pricing)](https://learn.microsoft.com/azure/ddos-protection/ddos-faq)
- [Network Watcher overview](https://learn.microsoft.com/azure/network-watcher/network-watcher-overview)
- [What is Global Secure Access](https://learn.microsoft.com/entra/global-secure-access/overview-what-is-global-secure-access)
- [Microsoft Entra Internet Access concept](https://learn.microsoft.com/entra/global-secure-access/concept-internet-access)
- [Microsoft Entra Private Access concept](https://learn.microsoft.com/entra/global-secure-access/concept-private-access)
- [GSA traffic forwarding profiles](https://learn.microsoft.com/entra/global-secure-access/concept-traffic-forwarding)
- [AZ-500 study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-500)
- [SC-100 study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/sc-100)
