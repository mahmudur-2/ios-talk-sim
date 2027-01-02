// What her hands made, shown inside the app, for src/phone/pages.tsx:
// - PhonePage is one page of hers. It is locked here a second time, whatever stands in it: nothing is loaded from anywhere, no link leads out of it, it opens nothing, and it leaves
//   nothing behind on the phone. What it has to show stands in it.
// - open() shows a file of hers (a PDF, a picture, a table) in the viewer that comes with iOS, and the copy on the phone is gone when he closes it. He can send it on from there.
// - web() shows a page of the web in Apple's own sheet, where nothing of this app is. glance() is Face ID, or the phone's code where there is none: was it he who said yes?
import ExpoModulesCore
import LocalAuthentication
import QuickLook
import SafariServices
import UIKit
import WebKit

// her page is given as text, so it has no address; these are the ways that lead to one
private let NOWHERE = """
[{"trigger":{"url-filter":"^https?:"},"action":{"type":"block"}},{"trigger":{"url-filter":"^wss?:"},"action":{"type":"block"}},\
{"trigger":{"url-filter":"^file:"},"action":{"type":"block"}}]
"""

public final class PhonePageView: ExpoView, WKNavigationDelegate {
  private let web: WKWebView
  private var html = ""
  private var shown = ""
  private var locked = false
  let onThere = EventDispatcher()

  required public init(appContext: AppContext? = nil) {
    let c = WKWebViewConfiguration()
    c.websiteDataStore = .nonPersistent()
    c.preferences.javaScriptCanOpenWindowsAutomatically = false
    c.allowsInlineMediaPlayback = true
    c.mediaTypesRequiringUserActionForPlayback = .all
    web = WKWebView(frame: .zero, configuration: c)
    super.init(appContext: appContext)
    clipsToBounds = true
    web.navigationDelegate = self
    web.allowsLinkPreview = false
    web.allowsBackForwardNavigationGestures = false
    web.isOpaque = false
    web.backgroundColor = .clear
    web.scrollView.backgroundColor = .clear
    web.scrollView.contentInsetAdjustmentBehavior = .never
    addSubview(web)
    // no lock, no page
    WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "nowhere", encodedContentRuleList: NOWHERE) { [weak self] rules, _ in
      guard let self, let rules else { return }
      self.web.configuration.userContentController.add(rules)
      self.locked = true
      self.shows()
    }
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    web.frame = bounds
  }

  func set(html: String) {
    self.html = html
    shows()
  }

  // what of it lies under the phone's own bars: it can be scrolled out from under them
  func set(top: Double, bottom: Double) {
    let insets = UIEdgeInsets(top: top, left: 0, bottom: bottom, right: 0)
    guard web.scrollView.contentInset != insets else { return }
    web.scrollView.contentInset = insets
    web.scrollView.verticalScrollIndicatorInsets = insets
    web.scrollView.contentOffset = CGPoint(x: 0, y: -top)
  }

  private func shows() {
    guard locked, !html.isEmpty, html != shown else { return }
    shown = html
    web.loadHTMLString(html, baseURL: nil)
  }

  // a place inside the page is no way out of it
  public func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
    navigationAction.request.url?.scheme == "about" ? .allow : .cancel
  }

  public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    let scroll = web.scrollView
    // from here on a page with no ground of its own stands on white, as in every browser. Until here nothing white flashes up before it
    web.isOpaque = true
    web.backgroundColor = nil
    scroll.backgroundColor = nil
    if scroll.contentOffset.y <= 0 { scroll.contentOffset = CGPoint(x: 0, y: -scroll.contentInset.top) }
    onThere()
  }

  // iOS takes the memory of a page back when it needs it: then the page is laid out anew
  public func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    shown = ""
    shows()
  }
}

// one file in the viewer of iOS. Everything here is on the main thread, where Apple calls it
private final class FileSession: NSObject, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
  private static var now: FileSession?   // the viewer does not hold whom it asks
  private let file: URL
  private let closed: () -> Void

  init(file: URL, closed: @escaping () -> Void) {
    self.file = file
    self.closed = closed
    super.init()
    Self.now = self
  }

  func numberOfPreviewItems(in controller: QLPreviewController) -> Int { 1 }

  func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem { file as NSURL }

  func previewControllerDidDismiss(_ controller: QLPreviewController) {
    try? FileManager.default.removeItem(at: file)
    Self.now = nil
    closed()
  }
}

public class PhonePageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhonePage")

    // name: what the file is called, with its ending, by which iOS knows what it is. true: he has closed it again; false: it could not be shown
    AsyncFunction("open") { (name: String, base64: String, promise: Promise) in
      DispatchQueue.main.async {
        let plain = name.components(separatedBy: CharacterSet(charactersIn: "/\\:")).joined(separator: " ").trimmingCharacters(in: CharacterSet(charactersIn: ". "))
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(plain.isEmpty ? "file" : plain)
        guard let data = Data(base64Encoded: base64), let over = self.appContext?.utilities?.currentViewController(),
              (try? data.write(to: file, options: [.atomic, .completeFileProtection])) != nil else {
          promise.resolve(false)
          return
        }
        let session = FileSession(file: file) { promise.resolve(true) }
        let viewer = QLPreviewController()
        viewer.dataSource = session
        viewer.delegate = session
        over.present(viewer, animated: true)
      }
    }

    Function("web") { (address: String) in
      guard let url = URL(string: address), url.scheme == "https" || url.scheme == "http" else { return }
      DispatchQueue.main.async {
        self.appContext?.utilities?.currentViewController()?.present(SFSafariViewController(url: url), animated: true)
      }
    }

    // why: the line under Apple's own question. false: it was not he, he closed it, or the phone has neither Face ID nor a code
    AsyncFunction("glance") { (why: String, promise: Promise) in
      LAContext().evaluatePolicy(.deviceOwnerAuthentication, localizedReason: why) { yes, _ in promise.resolve(yes) }
    }

    View(PhonePageView.self) {
      Events("onThere")
      Prop("html") { (view: PhonePageView, html: String) in view.set(html: html) }
      Prop("insets") { (view: PhonePageView, insets: [Double]) in view.set(top: insets.first ?? 0, bottom: insets.last ?? 0) }
    }
  }
}
