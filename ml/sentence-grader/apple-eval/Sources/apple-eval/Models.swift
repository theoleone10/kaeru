import Foundation
import FoundationModels

struct SampleRow: Decodable, Sendable {
    let id: String
    let text: String
    let point_id: String
    let level: String
    let title: String
    let meaning: String
    let target_forms: [String]
    let structure: String?
    let label: String
    let error_type: String?
}

struct ExistingID: Decodable, Sendable {
    let id: String
}

struct AppleOutputRow: Encodable, Sendable {
    let id: String
    let verdict: String?
    let error_type: String?
    let explanation: String?
    let ms: Double
    let status: String
    let error: String?

    enum CodingKeys: String, CodingKey {
        case id
        case verdict
        case error_type
        case explanation
        case ms
        case status
        case error
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(id, forKey: .id)
        try container.encode(verdict, forKey: .verdict)
        try container.encode(error_type, forKey: .error_type)
        try container.encode(explanation, forKey: .explanation)
        try container.encode(ms, forKey: .ms)
        try container.encode(status, forKey: .status)
        try container.encode(error, forKey: .error)
    }
}

@Generable
enum Verdict: String, Codable, Sendable {
    case correct
    case incorrect
}

@Generable
enum ErrorType: String, Codable, Sendable {
    case connection
    case meaning
    case register
    case particle
    case lookalike
    case ungrammatical
    case unnatural
}

@Generable
struct Judgment: Sendable {
    @Guide(description: "Whether the Japanese learner sentence is a complete, natural sentence that uses the target grammar point correctly.")
    let verdict: Verdict

    // CHECK: verify Optional<@Generable enum> is supported in your Xcode 26 SDK; if not, add `case none` to ErrorType.
    @Guide(description: "Required when verdict is incorrect; null when verdict is correct. Pick the single best error type.")
    let errorType: ErrorType?

    @Guide(description: "Short English explanation of the judgment (one concise sentence, under 20 words).")
    let explanation: String
}

enum PromptBuilder {
    static let instructions = """
    You are a strict Japanese language teacher judging a learner's practice sentence for a specific JLPT grammar point.

    A sentence is `correct` ONLY if ALL of the following hold:
    1. It is a complete, grammatical, natural Japanese sentence (reject fragments, bare grammar forms, shuffled words, or gibberish).
    2. It actually uses the target grammar point.
    3. It uses the target grammar point with the right attachment, particles, register, and meaning.

    Otherwise, mark `verdict` as `incorrect` and choose the single best-matching `errorType` from these 7 fixed types:
    - connection: Wrong form before or after the target point (conjugation or attachment error).
    - meaning: Grammatical, but the target point does not fit the meaning or situation.
    - register: Formality clash (e.g. casual form mixed into a polite です/ます frame).
    - particle: A particle error that breaks the target grammar structure.
    - lookalike: Used a similar grammar point instead of the target point.
    - ungrammatical: Other grammar errors in the sentence that make it broken or unclear (also use for fragments or gibberish).
    - unnatural: Grammatical, but no native speaker would say it.

    If `verdict` is `correct`, set `errorType` to null. Keep `explanation` brief and in English.
    """

    static func prompt(for row: SampleRow) -> String {
        var lines: [String] = [
            "JLPT Level: \(row.level)",
            "Target Grammar Point: \(row.title)",
            "Meaning: \(row.meaning)",
        ]
        if !row.target_forms.isEmpty {
            lines.append("Target Forms: \(row.target_forms.joined(separator: ", "))")
        }
        if let structure = row.structure, !structure.isEmpty {
            lines.append("Structure: \(structure)")
        }
        lines.append("Learner Sentence: \(row.text)")
        lines.append("")
        lines.append("Judge whether this learner sentence is correct for the target grammar point.")
        return lines.joined(separator: "\n")
    }
}
