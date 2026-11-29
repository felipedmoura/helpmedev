<?php

namespace App\Enums\Log;

/**
 * Single catalogue of audit log actions, pattern `domain.action`.
 */
enum LogAction: string
{
    case Br_CepLookupPerformed = 'br.cep_lookup_performed';
    case Br_CnpjLookupPerformed = 'br.cnpj_lookup_performed';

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

    case Web_InspectionPerformed = 'web.inspection_performed';
}
