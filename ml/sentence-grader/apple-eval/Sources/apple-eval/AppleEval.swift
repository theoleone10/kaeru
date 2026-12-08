import Darwin
import Foundation
import FoundationModels

struct CLIOptions: Sendable {
    var inputPath: String = "sample.jsonl"
    var outputPath: String = "apple.jsonl"
    var limit: Int? = nil
    var level: String? = nil

    static func parse(_ args: [String]) -> CLIOptions {
        var opts = CLIOptions()
        var i = 1
        while i < args.count {
            let arg = args[i]
            switch arg {
            case "--in":
                i += 1
                guard i < args.count else { fail("Missing value for --in") }
                opts.inputPath = args[i]
            case "--out":
                i += 1
                guard i < args.count else { fail("Missing value for --out") }
                opts.outputPath = args[i]
            case "--limit":
                i += 1
                guard i < args.count, let v = Int(args[i]), v >= 0 else {
                    fail("Invalid --limit value (expected non-negative integer)")
                }
                opts.limit = v
            case "--level":
                i += 1
                guard i < args.count else { fail("Missing value for --level") }
                opts.level = args[i].uppercased()
            case "-h", "--help":
                printUsage()
                exit(0)
            default:
                fail("Unknown argument: \(arg)")
            }
            i += 1
        }
        return opts
    }

    static func printUsage() {
        let usage = """
        Usage: apple-eval [--in sample.jsonl] [--out apple.jsonl] [--limit N] [--level N5..N1]

        Evaluates Japanese learner sentences using Apple's on-device FoundationModels.
        Results are appended immediately and already-completed IDs in --out are skipped.
        """
        print(usage)
    }

    static func fail(_ message: String) -> Never {
        writeStderr("Error: \(message)\n")
        printUsage()
        exit(2)
    }
}

func writeStderr(_ message: String) {
    fputs(message, stderr)
}

func splitJSONLines(_ text: String) -> [String] {
    text.split(separator: "\n", omittingEmptySubsequences: true).compactMap { slice in
        let raw = slice.hasSuffix("\r") ? String(slice.dropLast()) : String(slice)
        return raw.trimmingCharacters(in: .whitespaces).isEmpty ? nil : raw
    }
}

func loadCompletedIDs(from path: String) -> Set<String> {
    guard FileManager.default.fileExists(atPath: path) else {
        return []
    }
    guard let content = try? String(contentsOfFile: path, encoding: .utf8) else {
        return []
    }
    let decoder = JSONDecoder()
    var ids = Set<String>()
    for line in splitJSONLines(content) {
        if let data = line.data(using: .utf8),
           let row = try? decoder.decode(ExistingID.self, from: data) {
            ids.insert(row.id)
        }
    }
    return ids
}

func loadSampleRows(from path: String) -> [SampleRow] {
    guard let content = try? String(contentsOfFile: path, encoding: .utf8) else {
        writeStderr("Error: failed to read input file: \(path)\n")
        exit(1)
    }
    let decoder = JSONDecoder()
    var rows: [SampleRow] = []
    for (idx, line) in splitJSONLines(content).enumerated() {
        guard let data = line.data(using: .utf8) else { continue }
        do {
            rows.append(try decoder.decode(SampleRow.self, from: data))
        } catch {
            writeStderr("Error: failed to decode line \(idx + 1) of \(path): \(error)\n")
            exit(1)
        }
    }
    return rows
}

func elapsedMilliseconds(since start: ContinuousClock.Instant) -> Double {
    let d = start.duration(to: ContinuousClock().now)
    let ms = Double(d.components.seconds) * 1000.0 + Double(d.components.attoseconds) / 1e15
    return (ms * 10.0).rounded() / 10.0
}

func formatAvailabilityReason(_ reason: SystemLanguageModel.Availability.UnavailableReason) -> String {
    // CHECK: verify UnavailableReason cases in your Xcode 26 SDK
    switch reason {
    case .deviceNotEligible:
        return "deviceNotEligible (Mac hardware does not support Apple Intelligence)"
    case .appleIntelligenceNotEnabled:
        return "appleIntelligenceNotEnabled (enable Apple Intelligence in System Settings)"
    case .modelNotReady:
        return "modelNotReady (on-device model assets are still downloading or preparing)"
    @unknown default:
        return String(describing: reason)
    }
}

@main
struct AppleEval {
    static func main() async {
        let opts = CLIOptions.parse(CommandLine.arguments)

        let model = SystemLanguageModel.default
        switch model.availability {
        case .available:
            break
        case .unavailable(let reason):
            writeStderr("SystemLanguageModel is unavailable: \(formatAvailabilityReason(reason))\n")
            exit(1)
        }

        // CHECK: verify `supportsLocale(_:)` signature in your Xcode 26 SDK
        let jaLocale = Locale(identifier: "ja_JP")
        if !model.supportsLocale(jaLocale) {
            writeStderr("Warning: SystemLanguageModel.default.supportsLocale(ja_JP) returned false; continuing anyway.\n")
        }

        var rows = loadSampleRows(from: opts.inputPath)
        if let levelFilter = opts.level {
            rows = rows.filter { $0.level.uppercased() == levelFilter }
        }
        if let limit = opts.limit {
            rows = Array(rows.prefix(limit))
        }

        let completedIDs = loadCompletedIDs(from: opts.outputPath)
        let pendingRows = rows.filter { !completedIDs.contains($0.id) }

        if !completedIDs.isEmpty {
            print("Resuming: \(completedIDs.count) rows already in \(opts.outputPath); \(pendingRows.count) remaining out of \(rows.count).")
        } else {
            print("Evaluating \(pendingRows.count) rows from \(opts.inputPath) -> \(opts.outputPath)")
        }

        if pendingRows.isEmpty {
            print("Nothing to do.")
            return
        }

        let outURL = URL(fileURLWithPath: opts.outputPath)
        let parentDir = outURL.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: parentDir, withIntermediateDirectories: true)
        if !FileManager.default.fileExists(atPath: opts.outputPath) {
            FileManager.default.createFile(atPath: opts.outputPath, contents: nil)
        }

        guard let handle = try? FileHandle(forWritingTo: outURL) else {
            writeStderr("Error: cannot open output file for writing: \(opts.outputPath)\n")
            exit(1)
        }
        defer {
            try? handle.synchronize()
            try? handle.close()
        }
        do {
            try handle.seekToEnd()
        } catch {
            writeStderr("Error: failed to seek to end of \(opts.outputPath): \(error)\n")
            exit(1)
        }

        let encoder = JSONEncoder()
        encoder.outputFormatting = [.withoutEscapingSlashes]

        // CHECK: verify parameter label `sampling:` vs `samplingMode:` in your Xcode 26 SDK
        let genOptions = GenerationOptions(
            sampling: .greedy,
            maximumResponseTokens: 128
        )

        var okCount = 0
        var refusedCount = 0
        var errorCount = 0
        var processedCount = 0
        let totalPending = pendingRows.count

        let clock = ContinuousClock()
        for row in pendingRows {
            let start = clock.now
            let result: AppleOutputRow

            do {
                // Fresh session per row so no conversational context carries over.
                let session = LanguageModelSession(model: model, instructions: PromptBuilder.instructions)
                let prompt = PromptBuilder.prompt(for: row)
                // CHECK: verify `respond(to:generating:options:)` argument labels in your Xcode 26 SDK
                let response = try await session.respond(
                    to: prompt,
                    generating: Judgment.self,
                    options: genOptions
                )
                let elapsedMs = elapsedMilliseconds(since: start)
                let judgment = response.content
                let normalizedErrorType: String? = (judgment.verdict == .correct) ? nil : judgment.errorType?.rawValue
                result = AppleOutputRow(
                    id: row.id,
                    verdict: judgment.verdict.rawValue,
                    error_type: normalizedErrorType,
                    explanation: judgment.explanation.trimmingCharacters(in: .whitespacesAndNewlines),
                    ms: elapsedMs,
                    status: "ok",
                    error: nil
                )
                okCount += 1
            } catch let genError as LanguageModelSession.GenerationError {
                let elapsedMs = elapsedMilliseconds(since: start)
                // CHECK: verify LanguageModelSession.GenerationError case names and associated values in your Xcode 26 SDK
                switch genError {
                case .guardrailViolation(let context):
                    result = AppleOutputRow(
                        id: row.id,
                        verdict: nil,
                        error_type: nil,
                        explanation: nil,
                        ms: elapsedMs,
                        status: "refused",
                        error: "guardrailViolation: \(context.debugDescription)"
                    )
                    refusedCount += 1
                case .refusal(_, let context):
                    result = AppleOutputRow(
                        id: row.id,
                        verdict: nil,
                        error_type: nil,
                        explanation: nil,
                        ms: elapsedMs,
                        status: "refused",
                        error: "refusal: \(context.debugDescription)"
                    )
                    refusedCount += 1
                case .exceededContextWindowSize(let context):
                    result = AppleOutputRow(
                        id: row.id,
                        verdict: nil,
                        error_type: nil,
                        explanation: nil,
                        ms: elapsedMs,
                        status: "error",
                        error: "exceededContextWindowSize: \(context.debugDescription)"
                    )
                    errorCount += 1
                default:
                    result = AppleOutputRow(
                        id: row.id,
                        verdict: nil,
                        error_type: nil,
                        explanation: nil,
                        ms: elapsedMs,
                        status: "error",
                        error: String(describing: genError)
                    )
                    errorCount += 1
                }
            } catch {
                let elapsedMs = elapsedMilliseconds(since: start)
                result = AppleOutputRow(
                    id: row.id,
                    verdict: nil,
                    error_type: nil,
                    explanation: nil,
                    ms: elapsedMs,
                    status: "error",
                    error: String(describing: error)
                )
                errorCount += 1
            }

            do {
                var data = try encoder.encode(result)
                data.append(0x0A) // newline
                try handle.write(contentsOf: data)
                try handle.synchronize()
            } catch {
                writeStderr("Error: failed to append row \(row.id) to \(opts.outputPath): \(error)\n")
                exit(1)
            }

            processedCount += 1
            if processedCount % 25 == 0 || processedCount == totalPending {
                print("[\(processedCount)/\(totalPending)] ok=\(okCount) refused=\(refusedCount) error=\(errorCount)")
                fflush(stdout)
            }
        }
    }
}
