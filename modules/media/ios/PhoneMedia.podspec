# Native iOS screenshot picker using Apple PhotosUI (PHPickerViewController).
# Out-of-process privacy-preserving picker (no photo library permission required); zero disk writes, zero network calls.
Pod::Spec.new do |s|
  s.name           = 'PhoneMedia'
  s.version        = '1.0.0'
  s.summary        = 'Native iOS screenshot picker for the app'
  s.description    = 'Presents Apple PHPickerViewController filtered to screenshots and returns base64 image data in memory'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.swift"
end
