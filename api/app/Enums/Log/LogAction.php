<?php

namespace App\Enums\Log;

/**
 * Single catalogue of audit log actions, pattern `domain.action`.
 */
enum LogAction: string
{
    case Br_CepLookupPerformed = 'br.cep_lookup_performed';
    case Br_CnpjLookupPerformed = 'br.cnpj_lookup_performed';

    case Content_IngestionRunCompleted = 'content.ingestion_run_completed';
    case Content_ItemStatusChanged = 'content.item_status_changed';
    case Content_Pruned = 'content.pruned';
    case Content_SourceEnabledChanged = 'content.source_enabled_changed';
    case Content_SourceHealthChanged = 'content.source_health_changed';
    case Content_SourcesSynced = 'content.sources_synced';

    case Dns_LookupPerformed = 'dns.lookup_performed';
    case Dns_ReversePerformed = 'dns.reverse_performed';

    case Domain_RdapPerformed = 'domain.rdap_performed';

    case ExternalResource_Created = 'external_resource.created';
    case ExternalResource_Updated = 'external_resource.updated';
    case ExternalResource_Deleted = 'external_resource.deleted';

    case Health_DependencyStatusChanged = 'health.dependency_status_changed';

    case Mcp_ToolCalled = 'mcp.tool_called';

    case Queue_JobFailed = 'queue.job_failed';

    case Roadmap_Synced = 'roadmap.synced';
    case Roadmap_VoteChanged = 'roadmap.vote_changed';

    case Tls_CheckPerformed = 'tls.check_performed';

    case Web_InspectionPerformed = 'web.inspection_performed';
    case Web_SiteFilesRead = 'web.site_files_read';
}
