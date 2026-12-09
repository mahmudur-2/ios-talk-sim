// Native iOS screenshot picker for src/jobs/media.ts.
// Uses Apple's out-of-process PHPickerViewController (PhotosUI, iOS 16+ PHPickerFilter.screenshots) so no photo
// library permission is requested, loads image bytes strictly in memory, and sends nothing over the network.
import ExpoModulesCore
import PhotosUI
import UIKit
import UniformTypeIdentifiers

private let MAX_RAW_BYTES = 5_800_000   // ~7.73 MiB base64, safely under the 8 MiB toss ceiling

private final class PickerSession: NSObject, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
  private var done: (([String: Any]) -> Void)?

  init(done: @escaping ([String: Any]) -> Void) {
    self.done = done
  }

  private func finish(_ result: [String: Any]) {
    DispatchQueue.main.async {
      guard let cb = self.done else { return }
      self.done = nil
      cb(result)
    }
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    finish(["canceled": true])
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    picker.dismiss(animated: true)
    guard let first = results.first else {
      finish(["canceled": true])
      return
    }
    let provider = first.itemProvider
    let name = provider.suggestedName ?? "screenshot"
    guard provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) else {
      finish(["canceled": false, "error": "The selected item is not an image."])
      return
    }
    provider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, error in
      if let error = error {
        self.finish(["canceled": false, "error": error.localizedDescription])
        return
      }
      guard var bytes = data, !bytes.isEmpty else {
        self.finish(["canceled": false, "error": "Could not read the selected image."])
        return
      }
      if bytes.count > MAX_RAW_BYTES,
         let image = UIImage(data: bytes),
         let jpeg = image.jpegData(compressionQuality: 0.82) {
        bytes = jpeg
      }
      self.finish([
        "canceled": false,
        "base64": bytes.base64EncodedString(),
        "bytes": bytes.count,
        "name": name,
      ])
    }
  }
}

public class PhoneMediaModule: Module {
  private var session: PickerSession?

  public func definition() -> ModuleDefinition {
    Name("PhoneMedia")

    AsyncFunction("pickScreenshot") { (screenshotsOnly: Bool, promise: Promise) in
      DispatchQueue.main.async {
        guard self.session == nil else {
          promise.resolve(["canceled": false, "error": "A screenshot picker is already open."])
          return
        }
        guard let vc = self.appContext?.utilities?.currentViewController() else {
          promise.resolve(["canceled": false, "error": "No screen is ready to open the picker."])
          return
        }
        var config = PHPickerConfiguration()
        config.selectionLimit = 1
        config.filter = screenshotsOnly ? .screenshots : .images
        let picker = PHPickerViewController(configuration: config)
        let active = PickerSession { [weak self] result in
          self?.session = nil
          promise.resolve(result)
        }
        self.session = active
        picker.delegate = active
        picker.presentationController?.delegate = active
        vc.present(picker, animated: true)
      }
    }
  }
}
