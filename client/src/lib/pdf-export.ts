export async function exportToPDF(element: HTMLElement, filename: string = 'paste-export'): Promise<void> {
  try {
    // Lazy load both libraries to avoid bundling issues
    const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas')
    ]);
    
    // Create canvas from the element with reduced scale to avoid size limits
    const canvas = await html2canvas(element, {
      scale: 1, // Reduced scale to prevent canvas size issues
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      height: Math.min(element.scrollHeight, 14400), // Limit max height
      windowHeight: Math.min(element.scrollHeight, 14400),
    });

    const imgData = canvas.toDataURL('image/png');
    
    // Calculate PDF dimensions
    const imgWidth = 210; // A4 width in mm
    const pageHeight = 295; // A4 height in mm
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;

    // Create PDF
    const pdf = new jsPDF('p', 'mm', 'a4');
    let position = 0;

    // Add first page
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    // Add additional pages if content is longer than one page
    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    // Save the PDF
    pdf.save(`${filename}.pdf`);
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw new Error('Failed to generate PDF. Please try again.');
  }
}