const layoutMiddleware = (defaultLayout = 'layouts/main') => {
  return (req, res, next) => {
    res.renderWithLayout = (view, data = {}, layoutName = defaultLayout) => {
      const chosenLayout = layoutName || defaultLayout;
      const viewData = data || {};
      const sharedLocals = { ...(res.locals || {}) };
      const viewLocals = { ...sharedLocals, ...viewData };

      req.app.render(view, viewLocals, (viewErr, renderedView) => {
        if (viewErr) {
          return next(viewErr);
        }

        const layoutData = {
          ...sharedLocals,
          ...viewData,
          body: renderedView,
          layoutName: chosenLayout
        };

        return req.app.render(chosenLayout, layoutData, (layoutErr, layoutHtml) => {
          if (layoutErr) {
            return next(layoutErr);
          }
          return res.send(layoutHtml);
        });
      });
    };

    next();
  };
};

export default layoutMiddleware;
