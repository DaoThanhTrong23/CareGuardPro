const fs = require('fs');
const path = require('path');

const jsObjectPath = path.join(
  __dirname,
  '../node_modules/expo-modules-jsi/apple/Sources/ExpoModulesJSI/Runtime/Values/JavaScriptObject.swift'
);

const jsFunctionPath = path.join(
  __dirname,
  '../node_modules/expo-modules-jsi/apple/Sources/ExpoModulesJSI/Runtime/Values/JavaScriptFunction.swift'
);

const packageSwiftPath = path.join(
  __dirname,
  '../node_modules/expo-modules-jsi/apple/Package.swift'
);

// 1. Patch JavaScriptObject.swift
if (fs.existsSync(jsObjectPath)) {
  let content = fs.readFileSync(jsObjectPath, 'utf8');
  if (content.includes('nonisolated(unsafe) let slot = buffer.baseAddress!')) {
    content = content.replace(
      /nonisolated\(unsafe\) let slot = buffer\.baseAddress![\s\S]*?expo\.emplaceUndefined\(slot\)[\s\S]*?defer \{[\s\S]*?expo\.destroyValues\(slot, 1\)[\s\S]*?\}[\s\S]*?try runtime\._withUnsafeGuaranteedRef \{ runtime in[\s\S]*?try JavaScriptActor\.assumeIsolated \{[\s\S]*?try encode\(JavaScriptValue\.Slot\(slot\), runtime\)[\s\S]*?\}[\s\S]*?\}[\s\S]*?body\(slot\.pointee\)/,
      `let slot = UncheckedSendable(buffer.baseAddress!)
    expo.emplaceUndefined(slot.value)
    defer {
      expo.destroyValues(slot.value, 1)
    }
    // The runtime can't be deallocated during a call on its JavaScript thread, so it's borrowed without
    // a retain.
    try runtime._withUnsafeGuaranteedRef { runtime in
      try JavaScriptActor.assumeIsolated {
        try encode(JavaScriptValue.Slot(slot.value), runtime)
      }
    }
    body(slot.value.pointee)`
    );
    fs.writeFileSync(jsObjectPath, content, 'utf8');
    console.log('[patch-expo-modules-jsi] Patched JavaScriptObject.swift successfully');
  }
}

// 2. Patch JavaScriptFunction.swift
if (fs.existsSync(jsFunctionPath)) {
  let content = fs.readFileSync(jsFunctionPath, 'utf8');
  if (content.includes('nonisolated(unsafe) let arguments = storage.baseAddress!')) {
    content = content.replace(
      'nonisolated(unsafe) let arguments = storage.baseAddress!\n      nonisolated(unsafe) let result = arguments + argumentCount',
      'let arguments = UncheckedSendable(storage.baseAddress!)\n      let result = UncheckedSendable(arguments.value + argumentCount)'
    );
    content = content.replace('expo.emplaceUndefined(arguments + index)', 'expo.emplaceUndefined(arguments.value + index)');
    content = content.replace('expo.destroyValues(arguments, argumentCount + 1)', 'expo.destroyValues(arguments.value, argumentCount + 1)');
    content = content.replace(
      'JavaScriptValuesBuffer(runtime, start: arguments, count: argumentCount)',
      'JavaScriptValuesBuffer(runtime, start: arguments.value, count: argumentCount)'
    );
    content = content.replace(
      'expo.callFunctionInto(runtime.pointee, pointee, arguments, argumentCount, result)',
      'expo.callFunctionInto(runtime.pointee, pointee, arguments.value, argumentCount, result.value)'
    );
    content = content.replace(
      'JavaScriptUnownedValue(runtime.pointee, result)',
      'JavaScriptUnownedValue(runtime.pointee, result.value)'
    );
    fs.writeFileSync(jsFunctionPath, content, 'utf8');
    console.log('[patch-expo-modules-jsi] Patched JavaScriptFunction.swift successfully');
  }
}

// 3. Patch Package.swift to silence unknown warning groups
if (fs.existsSync(packageSwiftPath)) {
  let content = fs.readFileSync(packageSwiftPath, 'utf8');
  if (content.includes('"-Werror", "ImplicitStrongCapture"')) {
    content = content.replace('"-Werror", "ImplicitStrongCapture",', '// "-Werror", "ImplicitStrongCapture",');
    content = content.replace('"-Werror", "NoUsage",', '// "-Werror", "NoUsage",');
    fs.writeFileSync(packageSwiftPath, content, 'utf8');
    console.log('[patch-expo-modules-jsi] Patched Package.swift successfully');
  }
}
