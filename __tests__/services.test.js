import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { createMockRequest, createMockResponse } from './helpers/testHelpers.js';
import prisma from '../src/config/database.js';
import adminServiceController, { normalizeExternalUrl } from '../src/controllers/adminServiceController.js';
import publicServiceController, { getActiveServices, stripHtmlToExcerpt } from '../src/controllers/publicServiceController.js';
import sanitizeMiddleware, { sanitizeValue } from '../src/middleware/sanitize.js';

describe('Services Feature Test Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('1. Admin Controller CRUD Operations', () => {
    describe('index', () => {
      it('should list all services ordered by displayOrder asc and createdAt desc', async () => {
        const mockServices = [
          { id: 's1', title: 'Service 1', displayOrder: 0, isActive: true },
          { id: 's2', title: 'Service 2', displayOrder: 1, isActive: false }
        ];

        jest.spyOn(prisma.service, 'findMany').mockResolvedValue(mockServices);

        const req = createMockRequest();
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();

        await adminServiceController.index(req, res);

        expect(prisma.service.findMany).toHaveBeenCalledWith({
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }]
        });
        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'admin/services/index',
          expect.objectContaining({
            title: 'Manage Services',
            services: mockServices
          }),
          'layouts/admin'
        );
      });

      it('should handle database errors gracefully and redirect to /admin', async () => {
        jest.spyOn(prisma.service, 'findMany').mockRejectedValue(new Error('DB failure'));

        const req = createMockRequest({ session: {} });
        const res = createMockResponse();

        await adminServiceController.index(req, res);

        expect(req.session.flash?.error).toBe('Failed to load services');
        expect(res.redirect).toHaveBeenCalledWith('/admin');
      });
    });

    describe('create', () => {
      it('should render the service creation form', () => {
        const req = createMockRequest();
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();

        adminServiceController.create(req, res);

        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'admin/services/create',
          expect.objectContaining({ title: 'Add New Service' }),
          'layouts/admin'
        );
      });
    });

    describe('store', () => {
      it('should reject submission when title or content is missing', async () => {
        const req = createMockRequest({
          session: {},
          body: { title: '', content: '' }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(req.session.flash?.error).toBe('Title and content are required');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should create a service with auto-generated unique slug', async () => {
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(null);
        jest.spyOn(prisma.service, 'create').mockResolvedValue({
          id: 's1',
          title: 'Turnitin Check',
          slug: 'turnitin-check',
          content: '<p>Content</p>',
          externalLink: 'https://turnitin.com',
          displayOrder: 0,
          isActive: true
        });

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Turnitin Check',
            content: '<p>Content</p>',
            externalLink: 'https://turnitin.com',
            displayOrder: '0',
            isActive: 'true'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(prisma.service.create).toHaveBeenCalledWith({
          data: {
            title: 'Turnitin Check',
            slug: 'turnitin-check',
            content: '<p>Content</p>',
            externalLink: 'https://turnitin.com/',
            displayOrder: 0,
            isActive: true
          }
        });
        expect(req.session.flash?.success).toBe('Service created successfully');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services');
      });

      it('should auto-increment slug when slug collision occurs', async () => {
        // First findUnique returns an existing record, second returns null
        jest
          .spyOn(prisma.service, 'findUnique')
          .mockResolvedValueOnce({ id: 'existing-id' })
          .mockResolvedValueOnce(null);

        jest.spyOn(prisma.service, 'create').mockResolvedValue({ id: 's2' });

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Plagiarism Check',
            content: '<p>Detail</p>'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(prisma.service.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              slug: 'plagiarism-check-1'
            })
          })
        );
      });

      it('should automatically prepend https:// when externalLink lacks protocol scheme', async () => {
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(null);
        jest.spyOn(prisma.service, 'create').mockResolvedValue({ id: 's3' });

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Forms Service',
            content: '<p>Forms link</p>',
            externalLink: 'forms.gle/xyz123'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(prisma.service.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              externalLink: 'https://forms.gle/xyz123'
            })
          })
        );
      });

      it('should reject unsafe externalLink protocols like javascript:', async () => {
        const createSpy = jest.spyOn(prisma.service, 'create');

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Malicious Service',
            content: '<p>Bad link</p>',
            externalLink: "javascript:alert('xss')"
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(createSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toContain('External link must use HTTP or HTTPS protocol');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should reject unsafe externalLink protocols like data:', async () => {
        const createSpy = jest.spyOn(prisma.service, 'create');

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Data Protocol Service',
            content: '<p>Bad link</p>',
            externalLink: 'data:text/html,<script>alert(1)</script>'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(createSpy).not.toHaveBeenCalled();
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should reject submission containing base64 images to prevent database bloat', async () => {
        const createSpy = jest.spyOn(prisma.service, 'create');

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Base64 Image Service',
            content: '<p>Content</p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA" />'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(createSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toContain('gambar langsung (base64)');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should reject base64 images with spaces/tabs after data: scheme or alternate mime types', async () => {
        const createSpy = jest.spyOn(prisma.service, 'create');

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Base64 Space Service',
            content: '<p>Content</p><img src="data:  image/png;base64,iVBORw0KGgoAAAANSUhEUgAA" />'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(createSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toContain('gambar langsung (base64)');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should safely default displayOrder to 0 when non-numeric or negative strings are supplied', async () => {
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(null);
        jest.spyOn(prisma.service, 'create').mockResolvedValue({ id: 's-order' });

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Order Test Service',
            content: '<p>Order content</p>',
            displayOrder: 'invalid-number'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(prisma.service.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              displayOrder: 0
            })
          })
        );
      });

      it('should reject submission when content is empty Quill placeholder <p><br></p>', async () => {
        const createSpy = jest.spyOn(prisma.service, 'create');

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Empty Content Service',
            content: '  <p><br></p>  '
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(createSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toBe('Title and content are required');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should reject submission when content contains only whitespace or empty HTML tags like <p>&nbsp;</p>', async () => {
        const createSpy = jest.spyOn(prisma.service, 'create');

        const req = createMockRequest({
          session: {},
          body: {
            title: 'Empty Tags Service',
            content: '<p>&nbsp;</p><p><br/></p><div>   </div>'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(createSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toBe('Title and content are required');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/create');
      });

      it('should fallback to "service" slug candidate when title contains only non-alphanumeric characters', async () => {
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(null);
        jest.spyOn(prisma.service, 'create').mockResolvedValue({ id: 's-sym' });

        const req = createMockRequest({
          session: {},
          body: {
            title: '??? !!!',
            content: '<p>Valid content</p>'
          }
        });
        const res = createMockResponse();

        await adminServiceController.store(req, res);

        expect(prisma.service.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              slug: 'service'
            })
          })
        );
      });
    });

    describe('edit', () => {
      it('should render edit form for existing service', async () => {
        const mockService = {
          id: 's1',
          title: 'Existing Service',
          slug: 'existing-service'
        };
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(mockService);

        const req = createMockRequest({ params: { id: 's1' } });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();

        await adminServiceController.edit(req, res);

        expect(prisma.service.findUnique).toHaveBeenCalledWith({ where: { id: 's1' } });
        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'admin/services/edit',
          expect.objectContaining({ service: mockService }),
          'layouts/admin'
        );
      });

      it('should redirect if service not found', async () => {
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(null);

        const req = createMockRequest({ session: {}, params: { id: 's999' } });
        const res = createMockResponse();

        await adminServiceController.edit(req, res);

        expect(req.session.flash?.error).toBe('Service not found');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services');
      });
    });

    describe('update', () => {
      it('should update service details and sanitize externalLink', async () => {
        jest.spyOn(prisma.service, 'findUnique').mockResolvedValue(null);
        jest.spyOn(prisma.service, 'update').mockResolvedValue({ id: 's1' });

        const req = createMockRequest({
          session: {},
          params: { id: 's1' },
          body: {
            title: 'Updated Service',
            content: '<p>Updated content</p>',
            externalLink: 'example.com/portal',
            displayOrder: '2',
            isActive: 'true'
          }
        });
        const res = createMockResponse();

        await adminServiceController.update(req, res);

        expect(prisma.service.update).toHaveBeenCalledWith({
          where: { id: 's1' },
          data: {
            title: 'Updated Service',
            slug: 'updated-service',
            content: '<p>Updated content</p>',
            externalLink: 'https://example.com/portal',
            displayOrder: 2,
            isActive: true
          }
        });
        expect(req.session.flash?.success).toBe('Service updated successfully');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services');
      });

      it('should reject invalid externalLink during update', async () => {
        const updateSpy = jest.spyOn(prisma.service, 'update');

        const req = createMockRequest({
          session: {},
          params: { id: 's1' },
          body: {
            title: 'Updated Service',
            content: '<p>Content</p>',
            externalLink: 'javascript:void(0)'
          }
        });
        const res = createMockResponse();

        await adminServiceController.update(req, res);

        expect(updateSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toContain('External link must use HTTP or HTTPS protocol');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/s1/edit');
      });

      it('should reject update containing base64 images to prevent database bloat', async () => {
        const updateSpy = jest.spyOn(prisma.service, 'update');

        const req = createMockRequest({
          session: {},
          params: { id: 's1' },
          body: {
            title: 'Updated Service',
            content: '<p>Updated</p><img src="data:image/jpeg;base64,/9j/4AAQSkZJRg==" />'
          }
        });
        const res = createMockResponse();

        await adminServiceController.update(req, res);

        expect(updateSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toContain('gambar langsung (base64)');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/s1/edit');
      });

      it('should reject update when title or content is empty or only <p><br></p>', async () => {
        const updateSpy = jest.spyOn(prisma.service, 'update');

        const req = createMockRequest({
          session: {},
          params: { id: 's1' },
          body: {
            title: 'Updated Title',
            content: '<p><br></p>'
          }
        });
        const res = createMockResponse();

        await adminServiceController.update(req, res);

        expect(updateSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toBe('Title and content are required');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/s1/edit');
      });

      it('should reject update when content contains only whitespace or empty tags like <p>&nbsp;</p>', async () => {
        const updateSpy = jest.spyOn(prisma.service, 'update');

        const req = createMockRequest({
          session: {},
          params: { id: 's1' },
          body: {
            title: 'Updated Title',
            content: '<p>&nbsp;</p><span> </span>'
          }
        });
        const res = createMockResponse();

        await adminServiceController.update(req, res);

        expect(updateSpy).not.toHaveBeenCalled();
        expect(req.session.flash?.error).toBe('Title and content are required');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services/s1/edit');
      });
    });

    describe('destroy', () => {
      it('should delete service and redirect with flash success', async () => {
        jest.spyOn(prisma.service, 'delete').mockResolvedValue({ id: 's1' });

        const req = createMockRequest({ session: {}, params: { id: 's1' } });
        const res = createMockResponse();

        await adminServiceController.destroy(req, res);

        expect(prisma.service.delete).toHaveBeenCalledWith({ where: { id: 's1' } });
        expect(req.session.flash?.success).toBe('Service deleted successfully');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services');
      });

      it('should handle deletion failure gracefully', async () => {
        jest.spyOn(prisma.service, 'delete').mockRejectedValue(new Error('Delete error'));

        const req = createMockRequest({ session: {}, params: { id: 's1' } });
        const res = createMockResponse();

        await adminServiceController.destroy(req, res);

        expect(req.session.flash?.error).toBe('Failed to delete service');
        expect(res.redirect).toHaveBeenCalledWith('/admin/services');
      });
    });
  });

  describe('2. Public Gateway Operations', () => {
    describe('index', () => {
      it('should query active services with content and provide clean excerpts', async () => {
        const mockDbServices = [
          {
            id: 's1',
            title: 'Layanan Cek Turnitin',
            slug: 'layanan-cek-turnitin',
            content: '<p class="ql-align-center">Layanan pemeriksaan kesamaan teks <strong>Turnitin</strong> untuk sivitas akademika &amp; mahasiswa tingkat akhir.</p>',
            externalLink: 'https://example.com',
            displayOrder: 0
          }
        ];

        jest.spyOn(prisma.service, 'findMany').mockResolvedValue(mockDbServices);

        const req = createMockRequest();
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();

        await publicServiceController.index(req, res);

        expect(prisma.service.findMany).toHaveBeenCalledWith({
          where: { isActive: true },
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
          select: {
            id: true,
            title: true,
            slug: true,
            content: true,
            externalLink: true,
            displayOrder: true
          }
        });

        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'public/services/index',
          expect.objectContaining({
            title: 'Our Services',
            services: expect.arrayContaining([
              expect.objectContaining({
                id: 's1',
                title: 'Layanan Cek Turnitin',
                excerpt: 'Layanan pemeriksaan kesamaan teks Turnitin untuk sivitas akademika & mahasiswa tingkat akhir.'
              })
            ])
          }),
          'layouts/main'
        );
      });

      it('should render 500 page when database query fails', async () => {
        jest.spyOn(prisma.service, 'findMany').mockRejectedValue(new Error('DB failure'));

        const req = createMockRequest();
        const res = createMockResponse();

        await publicServiceController.index(req, res);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.render).toHaveBeenCalledWith('errors/500', expect.any(Object));
      });
    });

    describe('show', () => {
      it('should render active service details by slug', async () => {
        const mockService = {
          id: 's1',
          title: 'Konsultasi Riset',
          slug: 'konsultasi-riset',
          content: '<p>Panduan lengkap</p>',
          isActive: true
        };

        jest.spyOn(prisma.service, 'findFirst').mockResolvedValue(mockService);

        const req = createMockRequest({ params: { slug: 'konsultasi-riset' } });
        const res = createMockResponse();
        res.renderWithLayout = jest.fn();

        await publicServiceController.show(req, res, jest.fn());

        expect(prisma.service.findFirst).toHaveBeenCalledWith({
          where: { slug: 'konsultasi-riset', isActive: true }
        });
        expect(res.renderWithLayout).toHaveBeenCalledWith(
          'public/services/show',
          expect.objectContaining({
            title: 'Konsultasi Riset',
            service: mockService
          }),
          'layouts/main'
        );
      });

      it('should return HTTP 404 when service is not found', async () => {
        jest.spyOn(prisma.service, 'findFirst').mockResolvedValue(null);

        const req = createMockRequest({ params: { slug: 'non-existent' } });
        const res = createMockResponse();

        await publicServiceController.show(req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.render).toHaveBeenCalledWith('errors/404', expect.any(Object));
      });

      it('should return HTTP 404 when service exists but isActive is false', async () => {
        // Querying with isActive: true returns null for inactive service
        jest.spyOn(prisma.service, 'findFirst').mockResolvedValue(null);

        const req = createMockRequest({ params: { slug: 'inactive-service' } });
        const res = createMockResponse();

        await publicServiceController.show(req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.render).toHaveBeenCalledWith(
          'errors/404',
          expect.objectContaining({
            title: 'Service Not Found'
          })
        );
      });
    });
  });

  describe('3. Middleware getActiveServices', () => {
    it('should attach active services to res.locals.activeServices', async () => {
      const mockActiveServices = [
        { id: 's1', title: 'Service A', slug: 'service-a' },
        { id: 's2', title: 'Service B', slug: 'service-b' }
      ];

      jest.spyOn(prisma.service, 'findMany').mockResolvedValue(mockActiveServices);

      const req = createMockRequest();
      const res = createMockResponse();
      const next = jest.fn();

      await getActiveServices(req, res, next);

      expect(prisma.service.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
        select: {
          id: true,
          title: true,
          slug: true
        },
        take: 10
      });
      expect(res.locals.activeServices).toEqual(mockActiveServices);
      expect(next).toHaveBeenCalled();
    });

    it('should fallback to empty array on database error and call next()', async () => {
      jest.spyOn(prisma.service, 'findMany').mockRejectedValue(new Error('Connection error'));

      const req = createMockRequest();
      const res = createMockResponse();
      const next = jest.fn();

      await getActiveServices(req, res, next);

      expect(res.locals.activeServices).toEqual([]);
      expect(next).toHaveBeenCalled();
    });
  });

  describe('4. Rich-Text XSS Sanitization & Quill Class Formatting', () => {
    it('should preserve Quill text alignment classes (ql-align-center, ql-align-right, ql-align-justify)', () => {
      const input = '<p class="ql-align-center">Center Text</p><h2 class="ql-align-right">Right Heading</h2><p class="ql-align-justify">Justified Paragraph</p>';
      const sanitized = sanitizeValue(input);

      expect(sanitized).toContain('class="ql-align-center"');
      expect(sanitized).toContain('class="ql-align-right"');
      expect(sanitized).toContain('class="ql-align-justify"');
    });

    it('should preserve Quill indentation classes (ql-indent-*)', () => {
      const input = '<p class="ql-indent-1">Indent 1</p><li class="ql-indent-3">List Indent 3</li>';
      const sanitized = sanitizeValue(input);

      expect(sanitized).toContain('class="ql-indent-1"');
      expect(sanitized).toContain('class="ql-indent-3"');
    });

    it('should strip non-Quill or malicious classes while retaining valid Quill classes', () => {
      const input = '<p class="ql-align-center malicious-payload evil-class">Hello</p>';
      const sanitized = sanitizeValue(input);

      expect(sanitized).toContain('class="ql-align-center"');
      expect(sanitized).not.toContain('malicious-payload');
      expect(sanitized).not.toContain('evil-class');
    });

    it('should strip class attribute completely if no allowed classes are present', () => {
      const input = '<p class="random-unknown-class dangerous">Clean Content</p>';
      const sanitized = sanitizeValue(input);

      expect(sanitized).toBe('<p>Clean Content</p>');
    });

    it('should block malicious script tags, onerror attributes, and javascript: links', () => {
      const dangerousInput = `
        <p class="ql-align-center">Safe Text</p>
        <script>alert('pwned')</script>
        <img src="valid.jpg" onerror="alert('xss')" />
        <a href="javascript:alert('xss')">Click here</a>
      `;
      const sanitized = sanitizeValue(dangerousInput);

      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('onerror');
      expect(sanitized).not.toContain('javascript:');
      expect(sanitized).toContain('class="ql-align-center"');
    });

    it('should sanitize request body in sanitizeMiddleware', () => {
      const middleware = sanitizeMiddleware();
      const req = createMockRequest({
        body: {
          content: '<p class="ql-align-center">Rich content</p><script>evil()</script>',
          nested: {
            text: '<b class="bad">Bold</b>'
          }
        }
      });
      const res = createMockResponse();
      const next = jest.fn();

      middleware(req, res, next);

      expect(req.body.content).toContain('class="ql-align-center"');
      expect(req.body.content).not.toContain('<script>');
      expect(req.body.nested.text).toBe('<b>Bold</b>');
      expect(next).toHaveBeenCalled();
    });

    it('should strip data: URIs in src and href attributes to prevent base64 payload injection', () => {
      const input = `
        <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA" alt="pic" />
        <a href="data:text/html,<script>alert(1)</script>">Malicious Link</a>
      `;
      const sanitized = sanitizeValue(input);

      expect(sanitized).not.toContain('data:image/png;base64');
      expect(sanitized).not.toContain('data:text/html');
      expect(sanitized).toMatch(/<img alt="pic"\s*\/?>/);
      expect(sanitized).toContain('<a>Malicious Link</a>');
    });

    it('should preserve Quill classes case-insensitively and support font sizes/font families', () => {
      const input = `
        <p class="QL-ALIGN-CENTER">Upper Align</p>
        <span class="ql-size-large">Large Text</span>
        <span class="ql-font-serif">Serif Text</span>
      `;
      const sanitized = sanitizeValue(input);

      expect(sanitized).toContain('class="QL-ALIGN-CENTER"');
      expect(sanitized).toContain('class="ql-size-large"');
      expect(sanitized).toContain('class="ql-font-serif"');
    });
  });

  describe('5. Excerpt & URL Normalization Utilities', () => {
    describe('stripHtmlToExcerpt', () => {
      it('should strip HTML tags and decode HTML entities', () => {
        const html = '<p>Pelajari <strong>layanan</strong> SUAKA &amp; informasi&nbsp;terkait.</p>';
        const excerpt = stripHtmlToExcerpt(html);

        expect(excerpt).toBe('Pelajari layanan SUAKA & informasi terkait.');
      });

      it('should completely strip contents of <script>, <style>, and <svg> tags so code does not leak into excerpts', () => {
        const html = '<p>Layanan riset <script>alert("secret")</script><style>.hidden{display:none}</style>untuk mahasiswa.</p>';
        const excerpt = stripHtmlToExcerpt(html);

        expect(excerpt).toBe('Layanan riset untuk mahasiswa.');
        expect(excerpt).not.toContain('alert');
        expect(excerpt).not.toContain('display:none');
      });

      it('should decode named academic entities and prevent word collisions on table cells and block elements', () => {
        const html = '<table><tr><td>Layanan Tesis</td><td>Panduan &ndash; Info &hellip; &copy; 2026</td></tr></table>';
        const excerpt = stripHtmlToExcerpt(html);

        expect(excerpt).toBe('Layanan Tesis Panduan – Info … © 2026');
      });

      it('should strip trailing punctuation before appending ellipsis on word boundary truncation', () => {
        const html = '<p>Pelajari panduan layanan tugas akhir dan skripsi secara mendalam, lengkap dengan berbagai ketentuan akademik yang berlaku bagi mahasiswa.</p>';
        const excerpt = stripHtmlToExcerpt(html, 68);

        expect(excerpt.endsWith('…')).toBe(true);
        expect(excerpt).not.toMatch(/[,;:\-–—.]…$/);
      });

      it('should maintain word separation when stripping block tags', () => {
        const html = '<h1>Heading</h1><p>Paragraph text</p><br/><div>Bottom text</div>';
        const excerpt = stripHtmlToExcerpt(html);

        expect(excerpt).toBe('Heading Paragraph text Bottom text');
      });

      it('should truncate long text to clean length with ellipsis', () => {
        const longHtml = '<p>' + 'A'.repeat(50) + ' ' + 'B'.repeat(50) + ' ' + 'C'.repeat(50) + '</p>';
        const excerpt = stripHtmlToExcerpt(longHtml, 130);

        expect(excerpt.length).toBeLessThanOrEqual(132); // Max around 130 + ellipsis
        expect(excerpt.endsWith('…')).toBe(true);
      });

      it('should handle invalid or out-of-range numeric HTML entities gracefully without throwing RangeError', () => {
        const html = '<p>Normal text &#99999999; and hex &#x110000; and null &#0; entity</p>';
        expect(() => {
          const excerpt = stripHtmlToExcerpt(html);
          expect(excerpt).toBe('Normal text and hex and null entity');
        }).not.toThrow();
      });

      it('should handle empty, null, and non-string inputs safely', () => {
        expect(stripHtmlToExcerpt('')).toBe('');
        expect(stripHtmlToExcerpt(null)).toBe('');
        expect(stripHtmlToExcerpt(undefined)).toBe('');
        expect(stripHtmlToExcerpt(123)).toBe('');
      });
    });

    describe('normalizeExternalUrl', () => {
      it('should return null for empty or missing inputs', () => {
        expect(normalizeExternalUrl('')).toEqual({ valid: true, url: null, error: null });
        expect(normalizeExternalUrl(null)).toEqual({ valid: true, url: null, error: null });
        expect(normalizeExternalUrl('   ')).toEqual({ valid: true, url: null, error: null });
      });

      it('should prefix https:// when scheme is omitted', () => {
        const res = normalizeExternalUrl('forms.gle/academic-survey');
        expect(res.valid).toBe(true);
        expect(res.url).toBe('https://forms.gle/academic-survey');
      });

      it('should allow valid http and https urls', () => {
        const resHttps = normalizeExternalUrl('https://example.com/test');
        expect(resHttps.valid).toBe(true);
        expect(resHttps.url).toBe('https://example.com/test');

        const resHttp = normalizeExternalUrl('http://example.com/test');
        expect(resHttp.valid).toBe(true);
        expect(resHttp.url).toBe('http://example.com/test');
      });

      it('should reject non-HTTP schemes like javascript:, data:, and ftp:', () => {
        expect(normalizeExternalUrl('javascript:alert(1)').valid).toBe(false);
        expect(normalizeExternalUrl('data:text/html,test').valid).toBe(false);
        expect(normalizeExternalUrl('ftp://ftp.example.com').valid).toBe(false);
      });
    });
  });
});
