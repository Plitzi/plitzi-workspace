const StyleRemoveVariableMutation = /* GraphQL */ `
  mutation StyleRemoveVariableMutation($environment: String!, $branch: String, $category: String!, $name: String!) {
    StyleRemoveVariable(environment: $environment, branch: $branch, category: $category, name: $name) {
      category
      name
    }
  }
`;

export default StyleRemoveVariableMutation;
