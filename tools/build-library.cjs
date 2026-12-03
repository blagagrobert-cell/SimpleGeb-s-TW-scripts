const {buildEdition,run}=require('./build.cjs');
// Compatibility entry point: both editions now build from explicit source modules.
function buildLibrary(){return buildEdition('library');}
module.exports={buildLibrary};
if(require.main===module)run(['library'],process.argv.includes('--check'));
