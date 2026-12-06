export const productionProject='billiards-notebook-prod-a0102';
export function validateEnvironments(config,{allowUncreated=false}={}){
 const stage=config.env?.staging,prod=config.env?.production;
 for(const env of [stage,prod])if(env?.vars?.AUTH_MODE && env.vars.AUTH_MODE!=='invitation')throw Error('Unknown authorization mode');
 if(stage?.name!=='billiards-notebook-staging'||stage.vars?.APP_ENV!=='staging'||stage.d1_databases?.[0]?.database_id!=='bebba9fc-94e4-4b03-896c-d887970ab14c')throw Error('Unexpected staging target');
 if(!prod)return;
 if(prod.name!=='billiards-notebook-production'||prod.vars?.APP_ENV!=='production'||prod.vars.AUTH_MODE!=='invitation'||prod.vars.PRODUCTION_RESOURCE_NAME!==prod.name||!['false','true'].includes(prod.vars.CUSTOMER_ACCESS_ENABLED)||prod.preview_urls!==false)throw Error('Unexpected production target');
 const db=prod.d1_databases?.[0];
 if(db?.database_name!==prod.name||db.migrations_dir!=='migrations-production'||!/^[-0-9a-f]{36}$/.test(db.database_id)||db.database_id===stage.d1_databases[0].database_id||(!allowUncreated&&db.database_id.startsWith('00000000')))throw Error('Production database must be separate');
}
