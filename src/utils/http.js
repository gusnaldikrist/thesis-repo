import { optionalImport } from './moduleLoader.js';

const expressModule = await optionalImport('express', () => import('./stubs/express.js'));
const express = expressModule?.default ?? expressModule;

const serveStatic = express.static?.bind(express) ?? (() => (req, res, next) => {
  if (typeof next === 'function') {
    next();
  }
});

const jsonParser = express.json?.bind(express) ?? (() => (req, res, next) => {
  if (typeof next === 'function') {
    next();
  }
});

const urlencodedParser = express.urlencoded?.bind(express) ?? ((options) => (req, res, next) => {
  if (typeof next === 'function') {
    next();
  }
});

const Router = (...args) => (typeof express.Router === 'function' ? express.Router(...args) : () => {});

export { serveStatic, jsonParser as json, urlencodedParser as urlencoded, Router };
export default express;
