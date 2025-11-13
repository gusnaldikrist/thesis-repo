(function () {
  const PREVIEW_BUTTON_SELECTOR = '[data-action="preview-pdf"]';
  const PDF_WORKER_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const MOBILE_BREAKPOINT = '(max-width: 768px)';

  const pdfCache = new Map();

  const resolveCsrfToken = () => {
    if (typeof window === 'undefined') {
      return '';
    }
    if (typeof window.getCsrfToken === 'function') {
      return window.getCsrfToken();
    }
    if (typeof window.csrfToken === 'string') {
      return window.csrfToken;
    }
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  };

  const state = {
    open: false,
    pdfDoc: null,
    currentPage: 1,
    totalPages: 1,
    scale: 1.1,
    rendering: false,
    pendingRequest: null,
    currentUrl: null,
    downloadUrl: null,
    filename: 'Preview',
    fileSize: ''
  };

  const loadPdfData = async (url, options = {}) => {
    if (!url) {
      throw new Error('Preview URL is missing.');
    }

    const forceReload = Boolean(options.force);
    if (!forceReload && pdfCache.has(url)) {
      return pdfCache.get(url);
    }

    const csrfToken = resolveCsrfToken();
    const response = await fetch(url, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {})
      }
    });

    if (!response.ok) {
      const error = new Error('Failed to load PDF preview.');
      error.status = response.status;
      try {
        error.detail = await response.text();
      } catch (detailError) {
        error.detail = '';
      }
      throw error;
    }

    const buffer = await response.arrayBuffer();
    const data = new Uint8Array(buffer);
    pdfCache.set(url, data);
    return data;
  };

  const init = () => {
    if (typeof window === 'undefined') {
      return;
    }

    const modal = document.querySelector('[data-pdf-modal]');
    if (!modal) {
      return;
    }

    if (!window.pdfjsLib) {
      // Gracefully degrade: preview buttons will open direct download instead.
      attachFallbackHandlers();
      return;
    }

    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;

    const overlay = modal.querySelector('[data-pdf-overlay]');
    const canvas = modal.querySelector('[data-pdf-canvas]');
    const canvasWrapper = modal.querySelector('[data-pdf-canvas-wrapper]');
    const loadingIndicator = modal.querySelector('[data-pdf-loading]');
    const errorContainer = modal.querySelector('[data-pdf-error]');
    const errorText = errorContainer?.querySelector('[data-pdf-error-text]');
    const errorDetail = errorContainer?.querySelector('[data-pdf-error-detail]');
    const pageLabel = modal.querySelector('[data-pdf-page]');
    const totalLabel = modal.querySelector('[data-pdf-total]');
    const zoomLabel = modal.querySelector('[data-pdf-zoom]');
    const pageInput = modal.querySelector('[data-pdf-page-input]');
    const filenameLabel = modal.querySelector('[data-pdf-filename]');
    const filesizeLabel = modal.querySelector('[data-pdf-filesize]');
    const downloadLink = modal.querySelector('[data-pdf-download]');
    const container = modal.querySelector('[data-pdf-container]');

    if (!canvas || !canvas.getContext) {
      attachFallbackHandlers();
      return;
    }

    const context = canvas.getContext('2d');

    const isMobile = () => window.matchMedia && window.matchMedia(MOBILE_BREAKPOINT).matches;

    const showModal = () => {
      modal.classList.remove('hidden');
      document.body.classList.add('overflow-hidden');
      state.open = true;
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    };

    const hideModal = () => {
      modal.classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
      state.open = false;
      state.currentUrl = null;
      state.downloadUrl = null;
      state.filename = 'Preview';
      state.fileSize = '';
      clearError();
      setLoading(false);
      if (state.pdfDoc && typeof state.pdfDoc.destroy === 'function') {
        state.pdfDoc.destroy().catch(() => {});
      }
      state.pdfDoc = null;
      state.pendingRequest = null;
      canvas.height = 0;
      canvas.width = 0;
    };

    const setLoading = (loading) => {
      if (!loadingIndicator) {
        return;
      }

      if (loading) {
        loadingIndicator.removeAttribute('hidden');
        if (canvasWrapper) {
          canvasWrapper.classList.add('opacity-0');
        }
      } else {
        loadingIndicator.setAttribute('hidden', 'hidden');
        if (canvasWrapper) {
          canvasWrapper.classList.remove('opacity-0');
        }
      }
    };

    const clearError = () => {
      if (errorContainer) {
        errorContainer.setAttribute('hidden', 'hidden');
      }
    };

    const showError = (error) => {
      if (!errorContainer) {
        return;
      }

      let message = 'Unable to load PDF preview.';
      let detail = 'Please download the file directly or try again later.';

      if (error?.status === 403) {
        detail = 'This file is currently unavailable for online preview.';
      } else if (error?.status === 404) {
        detail = 'The requested file could not be found.';
      } else if (error?.status === 416) {
        detail = 'The server cannot fulfill the requested file range.';
      } else if (error?.detail) {
        detail = error.detail;
      } else if (error?.message) {
        detail = error.message;
      }

      if (errorText) {
        errorText.textContent = message;
      }
      if (errorDetail) {
        errorDetail.textContent = detail;
      }

      errorContainer.removeAttribute('hidden');
    };

    const updateToolbar = () => {
      if (pageLabel) {
        pageLabel.textContent = String(state.currentPage);
      }
      if (totalLabel) {
        totalLabel.textContent = String(state.totalPages);
      }
      if (zoomLabel) {
        zoomLabel.textContent = `${Math.round(state.scale * 100)}%`;
      }
      if (pageInput) {
        pageInput.value = String(state.currentPage);
        pageInput.max = String(state.totalPages);
      }
      if (filenameLabel) {
        filenameLabel.textContent = state.filename || 'Preview';
      }
      if (filesizeLabel) {
        if (state.fileSize) {
          filesizeLabel.textContent = state.fileSize;
          filesizeLabel.classList.remove('hidden');
        } else {
          filesizeLabel.textContent = '';
          filesizeLabel.classList.add('hidden');
        }
      }
      if (downloadLink) {
        const targetUrl = state.downloadUrl || state.currentUrl;
        downloadLink.href = targetUrl || '#';
        if (targetUrl) {
          downloadLink.setAttribute('download', '');
        } else {
          downloadLink.removeAttribute('download');
        }
      }
    };

    const render = async () => {
      if (!state.pdfDoc || !canvas) {
        return;
      }

      const request = state.pendingRequest;
      state.pendingRequest = null;

      if (!request) {
        return;
      }

      state.rendering = true;

      try {
        const pageNumber = Math.min(Math.max(request.page, 1), state.totalPages);
        const page = await state.pdfDoc.getPage(pageNumber);
        state.currentPage = pageNumber;
        state.scale = request.scale;

        const viewport = page.getViewport({ scale: state.scale });
        const devicePixelRatio = window.devicePixelRatio || 1;
        canvas.width = viewport.width * devicePixelRatio;
        canvas.height = viewport.height * devicePixelRatio;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
        await page.render({ canvasContext: context, viewport }).promise;
        clearError();
      } catch (error) {
        showError(error);
      } finally {
        state.rendering = false;
        updateToolbar();
        if (state.pendingRequest) {
          render();
        }
      }
    };

    const queueRender = (page, scale = state.scale) => {
      state.pendingRequest = { page, scale };
      if (!state.rendering) {
        render();
      }
    };

    const fitWidth = async () => {
      if (!state.pdfDoc || !container) {
        return;
      }
      try {
        const page = await state.pdfDoc.getPage(state.currentPage);
        const viewport = page.getViewport({ scale: 1 });
        const availableWidth = container.clientWidth - 32; // account for padding
        const nextScale = availableWidth > 0 ? availableWidth / viewport.width : state.scale;
        queueRender(state.currentPage, Math.max(nextScale, 0.5));
      } catch (error) {
        showError(error);
      }
    };

    const fitPage = async () => {
      if (!state.pdfDoc || !container) {
        return;
      }
      try {
        const page = await state.pdfDoc.getPage(state.currentPage);
        const viewport = page.getViewport({ scale: 1 });
        const availableWidth = container.clientWidth - 32;
        const availableHeight = container.clientHeight - 32;
        const widthScale = availableWidth > 0 ? availableWidth / viewport.width : state.scale;
        const heightScale = availableHeight > 0 ? availableHeight / viewport.height : state.scale;
        const nextScale = Math.max(Math.min(widthScale, heightScale), 0.5);
        queueRender(state.currentPage, nextScale);
      } catch (error) {
        showError(error);
      }
    };

    const loadDocument = async (meta, options = {}) => {
      try {
        setLoading(true);
        clearError();
        state.scale = 1.1;
        state.currentPage = 1;
        state.totalPages = 1;
        updateToolbar();

        const data = await loadPdfData(meta.url, options);
        const loadingTask = window.pdfjsLib.getDocument({ data });
        const doc = await loadingTask.promise;
        state.pdfDoc = doc;
        state.totalPages = doc.numPages;
        updateToolbar();
        queueRender(1, state.scale);
      } catch (error) {
        showError(error);
      } finally {
        setLoading(false);
      }
    };

    const openPreview = (meta) => {
      if (!meta || !meta.url) {
        if (meta?.downloadUrl) {
          window.open(meta.downloadUrl, '_blank', 'noopener');
        }
        return;
      }

      if (isMobile()) {
        window.open(meta.downloadUrl || meta.url, '_blank', 'noopener');
        return;
      }

      state.currentUrl = meta.url;
      state.downloadUrl = meta.downloadUrl || meta.url;
      state.filename = meta.label || 'Preview';
      state.fileSize = meta.size || '';

      showModal();
      updateToolbar();
      loadDocument(meta);
    };

    const handlePreviewClick = (event) => {
      event.preventDefault();
      const trigger = event.currentTarget;
      const meta = {
        url: trigger.getAttribute('data-preview-url'),
        downloadUrl: trigger.getAttribute('data-download-url'),
        label: trigger.getAttribute('data-file-label'),
        size: trigger.getAttribute('data-file-size')
      };
      openPreview(meta);
    };

    const attachButtonHandlers = () => {
      document.querySelectorAll(PREVIEW_BUTTON_SELECTOR).forEach((button) => {
        if (button.dataset.previewBound === 'true') {
          return;
        }
        button.dataset.previewBound = 'true';
        button.addEventListener('click', handlePreviewClick);
      });
    };

    attachButtonHandlers();

    const handleAction = (action) => {
      switch (action) {
        case 'close':
          hideModal();
          break;
        case 'zoom-in':
          queueRender(state.currentPage, Math.min(state.scale + 0.2, 4));
          break;
        case 'zoom-out':
          queueRender(state.currentPage, Math.max(state.scale - 0.2, 0.5));
          break;
        case 'prev':
          queueRender(Math.max(state.currentPage - 1, 1));
          break;
        case 'next':
          queueRender(Math.min(state.currentPage + 1, state.totalPages));
          break;
        case 'fit-width':
          fitWidth();
          break;
        case 'fit-page':
          fitPage();
          break;
        case 'retry':
          if (state.currentUrl) {
            loadDocument({ url: state.currentUrl }, { force: true });
          }
          break;
        case 'print':
          if (state.downloadUrl || state.currentUrl) {
            window.open(state.downloadUrl || state.currentUrl, '_blank', 'noopener');
          }
          break;
        default:
          break;
      }
    };

    modal.addEventListener('click', (event) => {
      const actionTarget = event.target.closest('[data-pdf-action]');
      if (actionTarget) {
        event.preventDefault();
        handleAction(actionTarget.getAttribute('data-pdf-action'));
        return;
      }

      if (event.target === overlay) {
        event.preventDefault();
        handleAction('close');
      }
    });

    if (pageInput) {
      pageInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          const value = Number(pageInput.value);
          if (Number.isFinite(value)) {
            queueRender(Math.min(Math.max(value, 1), state.totalPages));
          }
        }
      });

      pageInput.addEventListener('blur', () => {
        pageInput.value = String(state.currentPage);
      });
    }

    document.addEventListener('keydown', (event) => {
      if (!state.open) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        handleAction('close');
        return;
      }

      if (event.key === '+' || (event.key === '=' && event.shiftKey)) {
        event.preventDefault();
        handleAction('zoom-in');
        return;
      }

      if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        handleAction('zoom-out');
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleAction('prev');
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleAction('next');
      }
    });

    const handleResize = () => {
      if (!state.open) {
        return;
      }
      queueRender(state.currentPage, state.scale);
    };

    window.addEventListener('resize', handleResize);

    const observer = new MutationObserver((mutations) => {
      let shouldRebind = false;
      mutations.forEach((mutation) => {
        if (mutation.addedNodes && mutation.addedNodes.length) {
          shouldRebind = true;
        }
      });
      if (shouldRebind) {
        attachButtonHandlers();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  };

  const attachFallbackHandlers = () => {
    document.querySelectorAll(PREVIEW_BUTTON_SELECTOR).forEach((button) => {
      if (button.dataset.previewBound === 'true') {
        return;
      }
      button.dataset.previewBound = 'true';
      button.addEventListener('click', (event) => {
        event.preventDefault();
        const downloadUrl = button.getAttribute('data-download-url') || button.getAttribute('data-preview-url');
        if (downloadUrl) {
          window.open(downloadUrl, '_blank', 'noopener');
        }
      });
    });
  };

  document.addEventListener('DOMContentLoaded', init);
})();
