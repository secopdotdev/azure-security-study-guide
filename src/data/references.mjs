// Static reference data for the "Learn more — official docs" panel.
// Each Ref is { title, url, source }.  Only learn.microsoft.com and the
// additional hosts in ALLOWED_HOSTS are permitted — keep every URL at a
// stable doc-root or section landing page rather than a deep article slug.

/** @type {ReadonlySet<string>} */
export const ALLOWED_HOSTS = new Set([
  'learn.microsoft.com',
  'microsoft.com',
  'azure.microsoft.com',
  'techcommunity.microsoft.com',
  'www.microsoft.com',
  'github.com',
]);

/**
 * @typedef {Object} Ref
 * @property {string} title   Display title for the link
 * @property {string} url     Absolute URL — stable section root preferred
 * @property {string} source  Attribution label, e.g. "Microsoft Learn"
 */

/**
 * @typedef {Object} References
 * @property {Ref[]} global                      Exam-level / cross-cutting links
 * @property {{ [unitNumber: string]: Ref[] }} units   Per-unit links keyed "1".."8"
 */

/** @type {References} */
export const references = {
  global: [
    {
      title: 'AZ-500 Study Guide',
      url: 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-500',
      source: 'Microsoft Learn',
    },
    {
      title: 'Azure Security Engineer Associate (AZ-500)',
      url: 'https://learn.microsoft.com/en-us/credentials/certifications/azure-security-engineer/',
      source: 'Microsoft Learn',
    },
    {
      title: 'AZ-500T00 Course',
      url: 'https://learn.microsoft.com/en-us/training/courses/az-500t00',
      source: 'Microsoft Learn',
    },
    {
      title: 'SC-100 Cybersecurity Architect Exam',
      url: 'https://learn.microsoft.com/en-us/credentials/certifications/exams/sc-100/',
      source: 'Microsoft Learn',
    },
    {
      title: 'Microsoft Cybersecurity Reference Architectures (MCRA)',
      url: 'https://learn.microsoft.com/en-us/security/adoption/mcra',
      source: 'Microsoft Learn',
    },
    {
      title: 'Microsoft Cloud Security Benchmark (MCSB)',
      url: 'https://learn.microsoft.com/en-us/security/benchmark/azure/',
      source: 'Microsoft Learn',
    },
    {
      title: 'Zero Trust Guidance',
      url: 'https://learn.microsoft.com/en-us/security/zero-trust/',
      source: 'Microsoft Learn',
    },
    {
      title: 'Cloud Adoption Framework',
      url: 'https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/',
      source: 'Microsoft Learn',
    },
    {
      title: 'Azure Well-Architected Framework (Security)',
      url: 'https://learn.microsoft.com/en-us/azure/well-architected/security/',
      source: 'Microsoft Learn',
    },
  ],

  units: {
    '1': [
      {
        title: 'Microsoft Entra ID Documentation',
        url: 'https://learn.microsoft.com/en-us/entra/identity/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Role-Based Access Control (RBAC)',
        url: 'https://learn.microsoft.com/en-us/azure/role-based-access-control/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Entra Privileged Identity Management (PIM)',
        url: 'https://learn.microsoft.com/en-us/entra/id-governance/privileged-identity-management/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Entra Conditional Access',
        url: 'https://learn.microsoft.com/en-us/entra/identity/conditional-access/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Managed Identities for Azure Resources',
        url: 'https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/',
        source: 'Microsoft Learn',
      },
    ],

    '2': [
      {
        title: 'Azure Virtual Network Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/virtual-network/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Firewall Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/firewall/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Web Application Firewall (WAF)',
        url: 'https://learn.microsoft.com/en-us/azure/web-application-firewall/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Private Link Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/private-link/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure DDoS Protection Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/ddos-protection/',
        source: 'Microsoft Learn',
      },
    ],

    '3': [
      {
        title: 'Azure Key Vault Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/key-vault/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Storage Security Guide',
        url: 'https://learn.microsoft.com/en-us/azure/storage/common/storage-security-guide',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Managed HSM Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/key-vault/managed-hsm/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Encryption Overview',
        url: 'https://learn.microsoft.com/en-us/azure/security/fundamentals/encryption-overview',
        source: 'Microsoft Learn',
      },
    ],

    '4': [
      {
        title: 'Security Best Practices for Azure Virtual Machines',
        url: 'https://learn.microsoft.com/en-us/azure/security/fundamentals/iaas',
        source: 'Microsoft Learn',
      },
      {
        title: 'AKS Security Concepts',
        url: 'https://learn.microsoft.com/en-us/azure/aks/concepts-security',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Container Registry Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/container-registry/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Defender for Servers',
        url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-servers-introduction',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Defender for Containers',
        url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-containers-introduction',
        source: 'Microsoft Learn',
      },
    ],

    '5': [
      {
        title: 'Microsoft Defender for Cloud Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Policy Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/governance/policy/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Defender for Cloud Secure Score',
        url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/secure-score-security-controls',
        source: 'Microsoft Learn',
      },
      {
        title: 'Defender for Cloud Multicloud Support',
        url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/multicloud',
        source: 'Microsoft Learn',
      },
    ],

    '6': [
      {
        title: 'Microsoft Sentinel Documentation',
        url: 'https://learn.microsoft.com/en-us/azure/sentinel/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Defender XDR Documentation',
        url: 'https://learn.microsoft.com/en-us/defender-xdr/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Sentinel SOAR Capabilities',
        url: 'https://learn.microsoft.com/en-us/azure/sentinel/automation/',
        source: 'Microsoft Learn',
      },
      {
        title: 'MITRE ATT&CK Coverage in Microsoft Sentinel',
        url: 'https://learn.microsoft.com/en-us/azure/sentinel/mitre-coverage',
        source: 'Microsoft Learn',
      },
      {
        title: 'Threat Intelligence in Microsoft Sentinel',
        url: 'https://learn.microsoft.com/en-us/azure/sentinel/understand-threat-intelligence',
        source: 'Microsoft Learn',
      },
    ],

    '7': [
      {
        title: 'Azure App Service Security',
        url: 'https://learn.microsoft.com/en-us/azure/app-service/overview-security',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure API Management Security Controls',
        url: 'https://learn.microsoft.com/en-us/azure/api-management/api-management-security-controls',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Purview Documentation',
        url: 'https://learn.microsoft.com/en-us/purview/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Microsoft Purview Data Loss Prevention (DLP)',
        url: 'https://learn.microsoft.com/en-us/purview/dlp-learn-about-dlp',
        source: 'Microsoft Learn',
      },
    ],

    '8': [
      {
        title: 'Zero Trust Guidance',
        url: 'https://learn.microsoft.com/en-us/security/zero-trust/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Landing Zones',
        url: 'https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/landing-zone/',
        source: 'Microsoft Learn',
      },
      {
        title: 'Azure Business Continuity and Disaster Recovery (BCDR)',
        url: 'https://learn.microsoft.com/en-us/azure/reliability/business-continuity-management-program',
        source: 'Microsoft Learn',
      },
      {
        title: 'Ransomware Protection in Azure',
        url: 'https://learn.microsoft.com/en-us/azure/security/fundamentals/ransomware-protection',
        source: 'Microsoft Learn',
      },
    ],
  },
};
