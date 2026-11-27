// Confere que as regras de caminho funcionam igual em Swift (NSRegularExpression).
// Compilado junto com o PathRules.swift do app, no CI (macOS):
//   swiftc ios/App/Rules/PathRules.swift tests/swift/main.swift -o rules-check
//   ./rules-check shared/rules.json tests/fixtures/path-cases.json
// Os mesmos casos rodam em JavaScript em tests/rules.spec.js.
import Foundation

struct Case: Decodable {
    var path: String
    var from: String?
    var settings: [String: Bool]?
    var expect: String?
    var exempt: Bool?
}

let args = CommandLine.arguments
guard args.count == 3 else {
    print("uso: rules-check <rules.json> <path-cases.json>")
    exit(2)
}

do {
    let rules = try JSONDecoder().decode(RulesCore.self, from: Data(contentsOf: URL(fileURLWithPath: args[1])))
    guard rules.isValid else {
        print("FALHOU: rules.json inválido para o Swift (regex que o NSRegularExpression não aceita?)")
        exit(1)
    }
    let cases = try JSONDecoder().decode([Case].self, from: Data(contentsOf: URL(fileURLWithPath: args[2])))
    var failures = 0
    for c in cases {
        var s = RuleSettings()
        if let given = c.settings {
            s.blockReels = given["blockReels"] ?? s.blockReels
            s.blockExplore = given["blockExplore"] ?? s.blockExplore
            s.blockFeed = given["blockFeed"] ?? s.blockFeed
            s.allowDmReels = given["allowDmReels"] ?? s.allowDmReels
        }
        let got = rules.match(path: c.path, from: c.from, settings: s)?.id
        let exempt = rules.isExempt(path: c.path, from: c.from, settings: s)
        if got != c.expect || exempt != (c.exempt ?? false) {
            failures += 1
            print("FALHOU: \(c.path) vindo de \(c.from ?? "-"): esperado \(c.expect ?? "liberado"), veio \(got ?? "liberado") (exempt \(exempt))")
        }
    }
    if let id = RulesCore.reelID("/someone/reel/XYZ/"), id == "XYZ" {} else {
        failures += 1
        print("FALHOU: reelID")
    }
    print(failures == 0 ? "OK: \(cases.count) casos, Swift igual ao JavaScript." : "\(failures) falha(s).")
    exit(failures == 0 ? 0 : 1)
} catch {
    print("FALHOU: \(error)")
    exit(1)
}
