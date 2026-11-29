/** Synthetic documents (homologation environment, test CNPJ/CPF) used as the tool sample and in tests. */
export const NFE_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">
  <NFe>
    <infNFe Id="NFe35261111222333000181550010000012341123456780" versao="4.00">
      <ide>
        <cUF>35</cUF><cNF>12345678</cNF><natOp>Venda de mercadoria</natOp><mod>55</mod><serie>1</serie><nNF>1234</nNF>
        <dhEmi>2026-11-29T10:15:00-03:00</dhEmi><tpNF>1</tpNF><tpAmb>2</tpAmb>
      </ide>
      <emit>
        <CNPJ>11222333000181</CNPJ><xNome>Loja Exemplo Ltda</xNome><xFant>Loja Exemplo</xFant>
        <enderEmit><xLgr>Rua das Flores</xLgr><nro>100</nro><xBairro>Centro</xBairro><xMun>Sao Paulo</xMun><UF>SP</UF><CEP>01001000</CEP><fone>1130000000</fone></enderEmit>
        <IE>111222333444</IE><CRT>3</CRT>
      </emit>
      <dest>
        <CPF>52998224725</CPF><xNome>NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL</xNome>
        <enderDest><xLgr>Av. Brasil</xLgr><nro>500</nro><xBairro>Jardim</xBairro><xMun>Campinas</xMun><UF>SP</UF><CEP>13010000</CEP></enderDest>
        <indIEDest>9</indIEDest><email>cliente@example.com</email>
      </dest>
      <det nItem="1">
        <prod><cProd>TEC-01</cProd><xProd>Teclado mecanico</xProd><NCM>84716052</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>2.0000</qCom><vUnCom>150.00</vUnCom><vProd>300.00</vProd></prod>
        <imposto>
          <ICMS><ICMS00><orig>0</orig><CST>00</CST><vBC>300.00</vBC><pICMS>18.00</pICMS><vICMS>54.00</vICMS></ICMS00></ICMS>
          <PIS><PISAliq><CST>01</CST><vBC>300.00</vBC><pPIS>1.65</pPIS><vPIS>4.95</vPIS></PISAliq></PIS>
          <COFINS><COFINSAliq><CST>01</CST><vBC>300.00</vBC><pCOFINS>7.60</pCOFINS><vCOFINS>22.80</vCOFINS></COFINSAliq></COFINS>
        </imposto>
      </det>
      <det nItem="2">
        <prod><cProd>MOU-07</cProd><xProd>Mouse sem fio</xProd><NCM>84716053</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>1.0000</qCom><vUnCom>89.90</vUnCom><vProd>89.90</vProd></prod>
        <imposto>
          <ICMS><ICMS00><orig>0</orig><CST>00</CST><vBC>89.90</vBC><pICMS>18.00</pICMS><vICMS>16.18</vICMS></ICMS00></ICMS>
          <PIS><PISAliq><CST>01</CST><vBC>89.90</vBC><pPIS>1.65</pPIS><vPIS>1.48</vPIS></PISAliq></PIS>
          <COFINS><COFINSAliq><CST>01</CST><vBC>89.90</vBC><pCOFINS>7.60</pCOFINS><vCOFINS>6.83</vCOFINS></COFINSAliq></COFINS>
        </imposto>
      </det>
      <total>
        <ICMSTot><vBC>389.90</vBC><vICMS>70.18</vICMS><vST>0.00</vST><vProd>389.90</vProd><vFrete>15.00</vFrete><vDesc>10.00</vDesc><vIPI>0.00</vIPI><vPIS>6.43</vPIS><vCOFINS>29.63</vCOFINS><vNF>394.90</vNF></ICMSTot>
      </total>
      <pag><detPag><tPag>17</tPag><vPag>394.90</vPag></detPag></pag>
      <infAdic><infCpl>Pedido 98765. Documento de exemplo.</infCpl></infAdic>
    </infNFe>
  </NFe>
  <protNFe versao="4.00">
    <infProt><tpAmb>2</tpAmb><chNFe>35261111222333000181550010000012341123456780</chNFe><dhRecbto>2026-11-29T10:15:30-03:00</dhRecbto><nProt>135260000012345</nProt><cStat>100</cStat><xMotivo>Autorizado o uso da NF-e</xMotivo></infProt>
  </protNFe>
</nfeProc>`;

export const CTE_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">
  <CTe>
    <infCte Id="CTe35261111222333000181570010000004561123456781" versao="4.00">
      <ide>
        <cUF>35</cUF><CFOP>6353</CFOP><natOp>Prestacao de servico de transporte</natOp><mod>57</mod><serie>1</serie><nCT>456</nCT>
        <dhEmi>2026-11-29T08:00:00-03:00</dhEmi><tpAmb>2</tpAmb><modal>01</modal>
        <xMunIni>Sao Paulo</xMunIni><UFIni>SP</UFIni><xMunFim>Curitiba</xMunFim><UFFim>PR</UFFim>
      </ide>
      <compl><xObs>Entregar em horario comercial.</xObs></compl>
      <emit><CNPJ>11222333000181</CNPJ><IE>111222333444</IE><xNome>Transportes Exemplo Ltda</xNome><enderEmit><xLgr>Rod. Anhanguera</xLgr><nro>km 20</nro><xMun>Sao Paulo</xMun><UF>SP</UF></enderEmit></emit>
      <rem><CNPJ>11444777000161</CNPJ><xNome>Industria Exemplo SA</xNome><enderReme><xMun>Sao Paulo</xMun><UF>SP</UF></enderReme></rem>
      <dest><CPF>52998224725</CPF><xNome>CT-E EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL</xNome><enderDest><xMun>Curitiba</xMun><UF>PR</UF></enderDest></dest>
      <vPrest><vTPrest>320.00</vTPrest><vRec>320.00</vRec><Comp><xNome>Frete peso</xNome><vComp>280.00</vComp></Comp><Comp><xNome>Pedagio</xNome><vComp>40.00</vComp></Comp></vPrest>
      <imp><ICMS><ICMS00><CST>00</CST><vBC>320.00</vBC><pICMS>12.00</pICMS><vICMS>38.40</vICMS></ICMS00></ICMS></imp>
      <infCTeNorm><infCarga><vCarga>15000.00</vCarga><proPred>Pecas automotivas</proPred></infCarga></infCTeNorm>
    </infCte>
  </CTe>
  <protCTe versao="4.00">
    <infProt><tpAmb>2</tpAmb><chCTe>35261111222333000181570010000004561123456781</chCTe><dhRecbto>2026-11-29T08:00:40-03:00</dhRecbto><nProt>135260000067890</nProt><cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo></infProt>
  </protCTe>
</cteProc>`;
