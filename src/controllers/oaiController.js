import prisma from '../config/database.js';
import { escapeXml, getBaseUrl } from '../utils/seo.js';

// ponytail: no resumption tokens — fine up to a few thousand records; add cursor if the corpus grows big
const METADATA_PREFIX = 'oai_dc';

const xmlHeader = `<?xml version="1.0" encoding="UTF-8"?>`;

const respond = (req, res, body) => {
  const baseUrl = getBaseUrl(req);
  res.type('application/xml').send(
    `${xmlHeader}\n<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"\n` +
      `     xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n` +
      `     xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/ http://www.openarchives.org/OAI/2.0/OAI-PMH.xsd">\n` +
      `  <responseDate>${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</responseDate>\n` +
      `  <request${body.requestAttrs || ''}>${escapeXml(`${baseUrl}/oai`)}</request>\n` +
      body.payload +
      `\n</OAI-PMH>`
  );
};

const errorPayload = (code, message, requestAttrs = '') =>
  `<error code="${code}">${escapeXml(message)}</error>`;

const dcRecord = (thesis, base) => {
  const url = `${base}/thesis/${thesis.id}`;
  const dc = [
    ['dc:title', thesis.title],
    ['dc:title', thesis.titleEn],
    ['dc:creator', thesis.authorName],
    ['dc:subject', thesis.keywords],
    ['dc:description', thesis.abstractId],
    ['dc:description', thesis.abstractEn],
    ['dc:date', thesis.graduationYear ? String(thesis.graduationYear) : null],
    ['dc:type', 'Thesis'],
    ['dc:format', 'application/pdf'],
    ['dc:identifier', url],
    ['dc:language', thesis.abstractEn ? 'id; en' : 'id'],
    ['dc:publisher', thesis.department?.faculty?.name]
  ];
  const fields = dc
    .filter(([, v]) => v)
    .map(([tag, v]) => `      <${tag}>${escapeXml(v)}</${tag}>`)
    .join('\n');
  return (
    `    <record>\n      <header>\n        <identifier>${escapeXml(thesis.id)}</identifier>\n` +
    `        <datestamp>${thesis.updatedAt.toISOString().replace(/\.\d{3}Z$/, 'Z')}</datestamp>\n      </header>\n` +
    `      <metadata>\n        <oai_dc:dc xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/"\n` +
    `                   xmlns:dc="http://purl.org/dc/elements/1.1/">\n${fields}\n        </oai_dc:dc>\n      </metadata>\n    </record>`
  );
};

const fetchTheses = () =>
  prisma.thesis.findMany({
    where: { status: 'APPROVED' },
    select: {
      id: true,
      title: true,
      titleEn: true,
      authorName: true,
      keywords: true,
      abstractId: true,
      abstractEn: true,
      graduationYear: true,
      updatedAt: true,
      department: { select: { faculty: { select: { name: true } } } }
    },
    orderBy: { updatedAt: 'desc' }
  });

export const handle = async (req, res) => {
  const verb = req.query.verb;
  const base = getBaseUrl(req);
  const requestAttrs = verb ? ` verb="${escapeXml(verb)}"` : '';

  if (!verb) {
    return respond(req, res, { requestAttrs, payload: errorPayload('badVerb', 'Missing verb parameter') });
  }

  switch (verb) {
    case 'Identify': {
      let earliest = new Date().toISOString();
      try {
        const first = await prisma.thesis.findFirst({ where: { status: 'APPROVED' }, orderBy: { createdAt: 'asc' } });
        if (first) earliest = first.createdAt.toISOString();
      } catch { /* ponytail: Identify still valid with current date as earliest */ }
      const adminEmail = process.env.OAI_ADMIN_EMAIL || process.env.BACKUP_NOTIFICATION_EMAIL || 'admin@localhost';
      return respond(req, res, {
        requestAttrs,
        payload:
          `  <Identify>\n    <repositoryName>${escapeXml(process.env.REPOSITORY_NAME || 'SUAKA')}</repositoryName>\n` +
          `    <baseURL>${escapeXml(`${base}/oai`)}</baseURL>\n    <protocolVersion>2.0</protocolVersion>\n` +
          `    <adminEmail>${escapeXml(adminEmail)}</adminEmail>\n` +
          `    <earliestDatestamp>${earliest.replace(/\.\d{3}Z$/, 'Z')}</earliestDatestamp>\n` +
          `    <deletedRecord>no</deletedRecord>\n    <granularity>YYYY-MM-DDThh:mm:ssZ</granularity>\n  </Identify>`
      });
    }

    case 'ListMetadataFormats':
      return respond(req, res, {
        requestAttrs,
        payload:
          `  <ListMetadataFormats>\n    <metadataFormat>\n      <metadataPrefix>${METADATA_PREFIX}</metadataPrefix>\n` +
          `      <schema>http://www.openarchives.org/OAI/2.0/oai_dc.xsd</schema>\n` +
          `      <metadataNamespace>http://www.openarchives.org/OAI/2.0/oai_dc/</metadataNamespace>\n    </metadataFormat>\n  </ListMetadataFormats>`
      });

    // ponytail: repository has no sets configured — empty ListSets is spec-valid
    case 'ListSets':
      return respond(req, res, { requestAttrs, payload: '  <ListSets/>' });

    case 'ListIdentifiers':
    case 'ListRecords': {
      if (req.query.metadataPrefix !== METADATA_PREFIX) {
        return respond(req, res, {
          requestAttrs,
          payload: errorPayload('badArgument', `metadataPrefix must be ${METADATA_PREFIX}`)
        });
      }
      const theses = await fetchTheses();
      if (theses.length === 0) {
        return respond(req, res, { requestAttrs, payload: errorPayload('noRecordsMatch', 'No records match') });
      }
      const payload =
        verb === 'ListIdentifiers'
          ? `  <ListIdentifiers>\n${theses
              .map(
                (t) =>
                  `    <header><identifier>${escapeXml(t.id)}</identifier><datestamp>${t.updatedAt
                    .toISOString()
                    .replace(/\.\d{3}Z$/, 'Z')}</datestamp></header>`
              )
              .join('\n')}\n  </ListIdentifiers>`
          : `  <ListRecords>\n${theses.map((t) => dcRecord(t, base)).join('\n')}\n  </ListRecords>`;
      return respond(req, res, { requestAttrs, payload });
    }

    case 'GetRecord': {
      const raw = req.query.identifier;
      const id = typeof raw === 'string' ? raw.split(':').pop() : '';
      const thesis = id
        ? await prisma.thesis.findFirst({
            where: { id, status: 'APPROVED' },
            select: {
              id: true,
              title: true,
              titleEn: true,
              authorName: true,
              keywords: true,
              abstractId: true,
              abstractEn: true,
              graduationYear: true,
              updatedAt: true,
              department: { select: { faculty: { select: { name: true } } } }
            }
          })
        : null;
      if (!thesis) {
        return respond(req, res, { requestAttrs, payload: errorPayload('idDoesNotExist', 'No matching record') });
      }
      return respond(req, res, { requestAttrs, payload: `  <GetRecord>\n${dcRecord(thesis, base)}\n  </GetRecord>` });
    }

    default:
      return respond(req, res, { requestAttrs, payload: errorPayload('badVerb', 'Illegal verb') });
  }
};

export default { handle };
