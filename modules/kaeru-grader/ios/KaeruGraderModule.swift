import CoreML
import CryptoKit
import ExpoModulesCore
import UIKit

private let seqLen = 192

internal final class InvalidLengthException: Exception, @unchecked Sendable {
  override var reason: String { "inputIds and attentionMask must both have length \(seqLen)" }
}
internal final class ModelNotLoadedException: Exception, @unchecked Sendable {
  override var reason: String { "No model loaded and no previously loaded path; call loadModel first" }
}
internal final class ModelNotFoundException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "Model not found at \(param)" }
}
internal final class BadOutputException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "Unexpected model output: \(param)" }
}

public class KaeruGraderModule: Module {
  // Guards `model` and `compiledURL`. AsyncFunction bodies already run on a background queue.
  private let lock = NSLock()
  private var model: MLModel?
  private var compiledURL: URL?
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("KaeruGrader")

    OnCreate {
      observer = NotificationCenter.default.addObserver(
        forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: nil
      ) { [weak self] _ in
        // Drop the model but keep compiledURL so predict reloads lazily.
        guard let self else { return }
        self.lock.lock()
        self.model = nil
        self.lock.unlock()
      }
    }

    OnDestroy {
      if let observer { NotificationCenter.default.removeObserver(observer) }
      observer = nil
    }

    AsyncFunction("loadModel") { (path: String) -> [String: String] in
      let src = Self.url(path)
      guard FileManager.default.fileExists(atPath: src.path) else { throw ModelNotFoundException(src.path) }
      let compiled = try Self.compile(src)
      let loaded = try MLModel(contentsOf: compiled, configuration: Self.config())
      self.lock.lock()
      self.model = loaded
      self.compiledURL = compiled
      self.lock.unlock()
      return ["computeUnits": "all"]
    }

    AsyncFunction("unloadModel") {
      self.lock.lock()
      self.model = nil
      self.compiledURL = nil
      self.lock.unlock()
    }

    AsyncFunction("predict") { (inputIds: [Int], attentionMask: [Int]) -> [String: Any] in
      guard inputIds.count == seqLen, attentionMask.count == seqLen else { throw InvalidLengthException() }
      let m = try self.currentModel()
      let input = try MLDictionaryFeatureProvider(dictionary: [
        "input_ids": MLFeatureValue(multiArray: try Self.int32Array(inputIds)),
        "attention_mask": MLFeatureValue(multiArray: try Self.int32Array(attentionMask))
      ])
      let out = try m.prediction(from: input)
      guard let p = out.featureValue(for: "p_logit")?.multiArrayValue, p.count >= 1 else {
        throw BadOutputException("p_logit")
      }
      guard let e = out.featureValue(for: "err_logits")?.multiArrayValue, e.count >= 1 else {
        throw BadOutputException("err_logits")
      }
      // Flattened read via NSNumber subscript works for any shape / dtype.
      return ["pLogit": p[0].doubleValue, "errLogits": (0..<e.count).map { e[$0].doubleValue }]
    }

    AsyncFunction("sha256File") { (path: String) -> String in
      let handle = try FileHandle(forReadingFrom: Self.url(path))
      defer { try? handle.close() }
      var hasher = SHA256()
      while true {
        let done: Bool = try autoreleasepool {
          guard let chunk = try handle.read(upToCount: 4 * 1024 * 1024), !chunk.isEmpty else { return true }
          hasher.update(data: chunk)
          return false
        }
        if done { break }
      }
      return hasher.finalize().map { String(format: "%02x", $0) }.joined()
    }

    AsyncFunction("excludeFromBackup") { (path: String) in
      var url = Self.url(path)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try url.setResourceValues(values)
    }
  }

  private func currentModel() throws -> MLModel {
    lock.lock()
    defer { lock.unlock() }
    if let model { return model }
    guard let compiledURL else { throw ModelNotLoadedException() }
    let reloaded = try MLModel(contentsOf: compiledURL, configuration: Self.config())
    model = reloaded
    return reloaded
  }

  private static func config() -> MLModelConfiguration {
    let c = MLModelConfiguration()
    c.computeUnits = .all
    return c
  }

  private static func url(_ path: String) -> URL {
    if path.hasPrefix("file://"), let u = URL(string: path) { return u }
    return URL(fileURLWithPath: path)
  }

  // Compiles <x>.mlpackage once to sibling <x>.mlmodelc and reuses it afterwards.
  private static func compile(_ src: URL) throws -> URL {
    if src.pathExtension == "mlmodelc" { return src }
    let dest = src.deletingPathExtension().appendingPathExtension("mlmodelc")
    let fm = FileManager.default
    if fm.fileExists(atPath: dest.path) { return dest }
    let tmp = try MLModel.compileModel(at: src)
    try fm.moveItem(at: tmp, to: dest)
    return dest
  }

  private static func int32Array(_ values: [Int]) throws -> MLMultiArray {
    let a = try MLMultiArray(shape: [1, NSNumber(value: seqLen)], dataType: .int32)
    let p = a.dataPointer.bindMemory(to: Int32.self, capacity: seqLen)
    for i in 0..<seqLen { p[i] = Int32(truncatingIfNeeded: values[i]) }
    return a
  }
}
