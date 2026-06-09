import { Schema, Query } from 'mongoose';
import { ClsServiceManager } from 'nestjs-cls';

export function mongooseTenantPlugin(schema: Schema) {
  // Verify that the schema has tenantId defined
  if (!schema.paths['tenantId']) {
    // If tenantId doesn't exist, we don't apply the plugin to avoid errors on non-tenant collections
    return;
  }

  const queryMethods = [
    'find',
    'findOne',
    'countDocuments',
    'findOneAndUpdate',
    'findOneAndReplace',
    'findOneAndDelete',
    'distinct',
    'updateOne',
    'updateMany',
    'deleteOne',
    'deleteMany',
  ];

  queryMethods.forEach((method) => {
    schema.pre(method as any, function (this: Query<any, any>, next) {
      const cls = ClsServiceManager.getClsService();
      if (!cls || !cls.isActive()) {
        return next();
      }

      // Check for bypass options
      const bypassTenantFilter = cls.get('bypassTenantFilter');
      const queryBypass = this.getOptions()?.bypassTenant;
      if (bypassTenantFilter || queryBypass) {
        return next();
      }

      const tenantId = cls.get('tenantId');
      if (tenantId) {
        // Enforce the tenant filter
        this.where({ tenantId });
      }
      next();
    });
  });

  // Pre-validate hook to automatically populate tenantId on new documents
  schema.pre('validate', function (next) {
    const cls = ClsServiceManager.getClsService();
    if (!cls || !cls.isActive()) {
      return next();
    }

    const bypassTenantFilter = cls.get('bypassTenantFilter');
    if (bypassTenantFilter) {
      return next();
    }

    const tenantId = cls.get('tenantId');
    if (tenantId && !this.get('tenantId')) {
      this.set('tenantId', tenantId);
    }
    next();
  });

  schema.pre('insertMany', function (next, docs: any[]) {
    const cls = ClsServiceManager.getClsService();
    if (!cls || !cls.isActive()) {
      return next();
    }

    const bypassTenantFilter = cls.get('bypassTenantFilter');
    const tenantId = cls.get('tenantId');
    if (!bypassTenantFilter && tenantId && Array.isArray(docs)) {
      docs.forEach((doc) => {
        if (!doc.tenantId) {
          doc.tenantId = tenantId;
        }
      });
    }

    next();
  });

  // Pre-aggregate hook to inject the tenantId filter at the start of the pipeline
  schema.pre('aggregate', function (next) {
    const cls = ClsServiceManager.getClsService();
    if (!cls || !cls.isActive()) {
      return next();
    }

    const bypassTenantFilter = cls.get('bypassTenantFilter');
    const aggregateBypass = this.options?.bypassTenant;
    if (bypassTenantFilter || aggregateBypass) {
      return next();
    }

    const tenantId = cls.get('tenantId');
    if (tenantId) {
      const pipeline = this.pipeline();
      // Prepend a $match stage to isolate the pipeline by tenantId
      pipeline.unshift({ $match: { tenantId } });
    }
    next();
  });
}
