import { optionalDefaultImport } from './moduleLoader.js';

const joiModule = await optionalDefaultImport('joi', () => import('./stubs/joi.js'));
const Joi = joiModule?.default ?? joiModule;

const sanitizeNumeric = (value, helpers) => {
  if (value === '' || value === null || typeof value === 'undefined') {
    return null;
  }

  if (typeof value === 'number') {
    return String(value);
  }

  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return value;
  }

  return helpers?.error ? helpers.error('number.base') : value;
};

const thesisSubmissionSchema = Joi.object({
  intent: Joi.string().valid('draft', 'submit').default('draft'),
  title: Joi.string()
    .trim()
    .min(10)
    .max(500)
    .when('intent', { is: 'submit', then: Joi.any().required() })
    .messages({ 'string.empty': 'Title is required.' }),
  titleEn: Joi.string().trim().max(500).allow('', null),
  studentId: Joi.string()
    .trim()
    .pattern(/^\d+$/)
    .when('intent', { is: 'submit', then: Joi.any().required() })
    .messages({
      'string.empty': 'Student ID is required.',
      'string.pattern.base': 'Student ID must contain only digits.'
    }),
  departmentId: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/))
    .custom(sanitizeNumeric)
    .when('intent', { is: 'submit', then: Joi.any().required() })
    .messages({ 'alternatives.match': 'Department is required.' }),
  graduationYear: Joi.alternatives()
    .try(Joi.number().integer().min(2000).max(2100), Joi.string().pattern(/^\d+$/))
    .custom(sanitizeNumeric)
    .when('intent', { is: 'submit', then: Joi.any().required() })
    .messages({
      'number.min': 'Graduation year is out of range.',
      'number.max': 'Graduation year is out of range.'
    }),
  defenseDate: Joi.string()
    .allow('', null)
    .custom((value, helpers) => {
      if (!value) {
        return null;
      }
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) {
        return helpers.error('date.base');
      }
      return value;
    })
    .messages({ 'date.base': 'Defense date must be a valid date.' }),
  abstractId: Joi.string()
    .trim()
    .min(500)
    .max(2000)
    .when('intent', { is: 'submit', then: Joi.any().required() }),
  abstractEn: Joi.string()
    .trim()
    .min(500)
    .max(2000)
    .when('intent', { is: 'submit', then: Joi.any().required() }),
  keywords: Joi.string()
    .trim()
    .max(500)
    .when('intent', { is: 'submit', then: Joi.any().required() }),
  keywordsEn: Joi.string().trim().max(500).allow('', null),
  advisor1Id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/))
    .custom(sanitizeNumeric)
    .when('intent', { is: 'submit', then: Joi.any().required() })
    .messages({ 'alternatives.match': 'Main advisor is required.' }),
  advisor2Id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/))
    .allow('', null)
    .custom(sanitizeNumeric),
  examiner1Id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/))
    .allow('', null)
    .custom(sanitizeNumeric),
  examiner2Id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/))
    .allow('', null)
    .custom(sanitizeNumeric),
  examiner3Id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().pattern(/^\d+$/))
    .allow('', null)
    .custom(sanitizeNumeric)
});

export const validateThesis = (data = {}) => {
  const { error, value } = thesisSubmissionSchema.validate(data, {
    abortEarly: false,
    convert: false,
    stripUnknown: true
  });

  if (error) {
    throw {
      name: 'ValidationError',
      message: 'Validation failed',
      details: error.details
    };
  }

  return value;
};

export const createValidationMiddleware = (schema) => (req, res, next) => {
  if (!schema || typeof schema.validate !== 'function') {
    return next();
  }

  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    convert: false,
    stripUnknown: true
  });

  if (error) {
    const details = error.details?.map((detail) => ({
      field: Array.isArray(detail?.path) ? detail.path.join('.') : detail?.context?.label || detail?.path || '',
      message: detail?.message || 'Invalid value'
    }));

    return res.status(400).json({
      error: 'Validation failed',
      details
    });
  }

  req.validated = value;
  return next();
};

export { thesisSubmissionSchema };
