import { PRIMITIVE } from '@/theme'
import type { ResourceKind } from '@/types'

/**
 * Validates and normalizes an external HTTP(S) URL.
 * Blocks dangerous schemes (`javascript:`, `data:`, `vbscript:`, `file:`, etc.)
 * and normalizes schemeless domain inputs (e.g. `powerbi.com/...`) to `https://`.
 * Returns `''` if the input is empty or not a valid HTTP(S) URL.
 */
export function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  // Strip ASCII control characters and trim whitespace
  const trimmed = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim()
  if (!trimmed || trimmed.startsWith('//')) return ''

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) {
    return ''
  }

  const candidate = hasScheme ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return ''
    }
    if (!parsed.hostname) {
      return ''
    }
    return candidate
  } catch {
    return ''
  }
}

export function extractDomain(url: string): string {
  const safe = sanitizeHttpUrl(url)
  if (!safe) return ''
  try {
    const u = new URL(safe)
    return u.hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export interface PlatformBadge {
  name: string
  color: string
}

export function getPlatformBadge(url: string): PlatformBadge | null {
  if (!url) return null
  const lower = url.toLowerCase()
  // SAP Systems (Fiori, S/4HANA, BTP, SAC, Ariba, Concur, SuccessFactors)
  if (
    lower.includes('sap.com') ||
    lower.includes('ondemand.com') ||
    lower.includes('sapanalytics.cloud') ||
    lower.includes('successfactors.com') ||
    lower.includes('concursolutions.com') ||
    lower.includes('ariba.com') ||
    lower.includes('fiori') ||
    lower.includes('s4hana')
  ) {
    return { name: 'SAP', color: PRIMITIVE.sap[500] }
  }
  // Microsoft Fabric & Power BI
  if (lower.includes('powerbi.com') || lower.includes('fabric.microsoft.com')) {
    return { name: 'Power BI', color: PRIMITIVE.amber[600] }
  }
  // Microsoft 365 (SharePoint, OneDrive, Teams, Office)
  if (
    lower.includes('sharepoint.com') ||
    lower.includes('office.com') ||
    lower.includes('teams.microsoft.com') ||
    lower.includes('onedrive')
  ) {
    return { name: 'M365', color: PRIMITIVE.sky[600] }
  }
  // Atlassian (Jira, Confluence)
  if (lower.includes('atlassian.net') || lower.includes('jira') || lower.includes('confluence')) {
    return { name: 'Atlassian', color: PRIMITIVE.blue[600] }
  }
  // Google Workspace
  if (lower.includes('docs.google.com') || lower.includes('drive.google.com')) {
    return { name: 'Google', color: PRIMITIVE.red[500] }
  }
  // Databricks / Snowflake
  if (lower.includes('databricks.com')) {
    return { name: 'Databricks', color: PRIMITIVE.red[600] }
  }
  if (lower.includes('snowflake.com')) {
    return { name: 'Snowflake', color: PRIMITIVE.sky[500] }
  }
  // Salesforce / ServiceNow
  if (lower.includes('salesforce.com') || lower.includes('force.com')) {
    return { name: 'Salesforce', color: PRIMITIVE.sky[600] }
  }
  if (lower.includes('service-now.com')) {
    return { name: 'ServiceNow', color: PRIMITIVE.emerald[600] }
  }
  // GitHub / GitLab
  if (lower.includes('github.com')) {
    return { name: 'GitHub', color: PRIMITIVE.slate[600] }
  }
  return null
}

export function detectKindFromUrl(url: string): ResourceKind | null {
  const lower = url.toLowerCase()
  if (
    lower.includes('powerbi.com') ||
    lower.includes('fabric.microsoft.com') ||
    lower.includes('sapanalytics.cloud') ||
    lower.includes('tableau.com') ||
    lower.includes('looker.com')
  ) {
    return 'report'
  }
  if (
    lower.includes('databricks.com') ||
    lower.includes('colab.research.google') ||
    lower.includes('jupyter')
  ) {
    return 'notebook'
  }
  if (
    lower.includes('datafactory.azure.com') ||
    lower.includes('airflow') ||
    lower.includes('pipeline') ||
    lower.includes('jenkins')
  ) {
    return 'pipeline'
  }
  if (
    lower.includes('lakehouse') ||
    lower.includes('synapse') ||
    lower.includes('snowflake.com') ||
    lower.includes('hanacloud')
  ) {
    return 'lakehouse'
  }
  if (
    lower.includes('notion.so') ||
    lower.includes('docs.google.com') ||
    lower.includes('confluence') ||
    lower.includes('sharepoint.com')
  ) {
    return 'note'
  }
  if (
    lower.includes('sap.com') ||
    lower.includes('ondemand.com') ||
    lower.includes('fiori') ||
    lower.includes('s4hana') ||
    lower.includes('successfactors') ||
    lower.includes('concur') ||
    lower.includes('ariba')
  ) {
    return 'link'
  }
  return null
}
