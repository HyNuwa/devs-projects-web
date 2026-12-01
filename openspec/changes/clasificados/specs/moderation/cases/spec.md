## MODIFIED Requirements

### Requirement: Reporting published content
A signed-in user SHALL be able to report a visible material, reseña de cursada, experiencia de final, evento or aviso de Clasificados with one of the fixed reasons: spam o contenido repetido, insultos o acoso, expone datos personales, no relacionado con la materia, información posiblemente engañosa, or otro motivo with a required explanation of at most 1000 characters. For an evento or aviso, «no relacionado con la materia» SHALL read «no relacionado con la vida universitaria», and it keeps the same meaning in casos. A user SHALL NOT report their own content, content that is not publicly visible, or the same content twice.

#### Scenario: Student reports a material
- **WHEN** a signed-in student reports a published material for «no relacionado con la materia»
- **THEN** the report is recorded, joins the material's open caso (creating one if needed), and the material stays visible

#### Scenario: Student reports an evento
- **WHEN** a signed-in student reports a published evento for «no relacionado con la vida universitaria»
- **THEN** the report is recorded, joins the evento's open caso (creating one if needed), and the evento stays visible

#### Scenario: Second report from the same account
- **WHEN** the same account reports the same content again
- **THEN** the request is refused and the existing report is unchanged

#### Scenario: Author reports their own content
- **WHEN** the author tries to report their own reseña
- **THEN** the request is refused

#### Scenario: Visitor tries to report
- **WHEN** a signed-out visitor activates «Reportar»
- **THEN** they are asked to sign in and returned to the same content afterwards

#### Scenario: Student reports an aviso
- **WHEN** a signed-in student reports an available aviso for potentially misleading information
- **THEN** the report opens or joins that aviso's caso, and the caso is labeled with the aviso's title
