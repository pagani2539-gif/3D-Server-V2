'use strict';

// Production runs with Node's default warning printer disabled so that known
// warnings from the locked legacy MongoDB stack do not look like application
// failures to field technicians. Unknown warnings are still printed here.
const isKnownLegacyDependencyWarning = (warning) => {
    const message = String(warning && warning.message || '');
    const stack = String(warning && warning.stack || '');

    const isMongoCircularWarning =
        /Accessing non-existent property '(count|findOne|remove|updateOne)' of module exports inside circular dependency/.test(message)
        && /node_modules[\\/]mongodb[\\/]lib[\\/]operations[\\/]db_ops\.js/.test(stack);

    const isMongooseArrayDeprecation =
        (warning && warning.code === 'DEP0044' || /util\.isArray.*deprecated/i.test(message))
        && /node_modules[\\/]mongoose[\\/]lib[\\/]aggregate\.js/.test(stack);

    return isMongoCircularWarning || isMongooseArrayDeprecation;
};

process.on('warning', (warning) => {
    if (isKnownLegacyDependencyWarning(warning)) return;

    const output = warning && warning.stack
        ? warning.stack
        : `${warning && warning.name || 'Warning'}: ${warning && warning.message || warning}`;
    process.stderr.write(`${output}\n`);
});
