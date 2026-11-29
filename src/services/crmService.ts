export interface SendEvidenceParams {
  crmBaseUrl: string;
  crmSecretToken: string;
  leadId: string;
  blob: Blob;
  filename: string;
}

export async function sendEvidenceToCrm({
  crmBaseUrl,
  crmSecretToken,
  leadId,
  blob,
  filename,
}: SendEvidenceParams): Promise<void> {
  const cleanUrl = crmBaseUrl.trim().replace(/\/+$/, '');
  const cleanLeadId = leadId.trim();

  if (!cleanUrl) {
    throw new Error('CRM Base URL is not configured. Add it in API Settings.');
  }

  if (!cleanLeadId) {
    throw new Error('Lead ID is required.');
  }

  const ext = blob.type === 'image/png' ? 'png' : 'jpg';
  const base = filename.replace(/\.(png|jpe?g)$/i, '');
  const uploadName = `${base}-4k.${ext}`;

  const response = await fetch('/api/crm/send-evidence', {
    method: 'POST',
    headers: {
      'Content-Type': blob.type || 'image/jpeg',
      'x-crm-base-url': cleanUrl,
      'x-crm-secret-token': crmSecretToken.trim(),
      'x-lead-id': cleanLeadId,
      'x-filename': uploadName,
      'x-mime-type': blob.type || 'image/jpeg',
    },
    body: blob,
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
  };

  if (!response.ok || !data.ok) {
    throw new Error(data.error || `CRM upload failed (HTTP ${response.status}).`);
  }
}
